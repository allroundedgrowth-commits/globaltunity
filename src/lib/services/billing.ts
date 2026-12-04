// Pro plan billing through Paystack (on when PAYSTACK_SECRET_KEY and PAYSTACK_PLAN_CODE are set).
//
// Flow: the user starts checkout -> Paystack's hosted page -> back to /account/billing/callback,
// where the transaction is verified with Paystack's API before anything changes. Webhooks and the
// daily job then keep the plan in step with Paystack. Every webhook re-reads the subscription
// from the API, so a replayed or reordered webhook cannot grant Pro.

import { randomBytes } from 'node:crypto'
import prisma from '@/lib/db/client'
import { env } from '@/lib/env'
import { AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { PaystackClient, PaystackError, type PaystackPlan, type PaystackSubscription } from '@/lib/billing/paystack'

const DAY = 86_400_000
/** Paystack retries a failed renewal; Pro stays on this long past the period end meanwhile. */
const GRACE_MS = 3 * DAY
const PRO_STATUSES = ['active', 'non-renewing', 'attention']

let clientOverride: PaystackClient | null | undefined
export function setPaystackForTests(c: PaystackClient | null | undefined) {
  clientOverride = c
}

function config() {
  const e = env()
  return e.PAYSTACK_SECRET_KEY && e.PAYSTACK_PLAN_CODE ? { secret: e.PAYSTACK_SECRET_KEY, planCode: e.PAYSTACK_PLAN_CODE } : null
}
export const billingEnabled = () => config() !== null

function client(): { api: PaystackClient; planCode: string } {
  const c = config()
  if (!c) throw new AppError('CONFLICT', 'Payments are not set up on this site yet')
  return { api: clientOverride ?? new PaystackClient(c.secret), planCode: c.planCode }
}

/** Whether a subscription row gives Pro right now. */
export function isProActive(s: { status: string; currentPeriodEnd: Date | null } | null | undefined, now = new Date()) {
  if (!s || !PRO_STATUSES.includes(s.status)) return false
  return !s.currentPeriodEnd || s.currentPeriodEnd.getTime() + GRACE_MS > now.getTime()
}

/**
 * Whether Pro can be sold, without revealing any configuration value:
 * off = variables not set in this deployment; key_rejected = Paystack refused the secret key;
 * plan_not_found = the plan code does not exist for this key (often a live plan with a test key,
 * or the reverse); unreachable = Paystack did not answer.
 */
export type BillingStatus = 'off' | 'ok' | 'key_rejected' | 'plan_not_found' | 'unreachable'

const failureOf = (err: unknown): BillingStatus => {
  const s = err instanceof PaystackError ? err.httpStatus : undefined
  return s === 401 || s === 403 ? 'key_rejected' : s === 400 || s === 404 ? 'plan_not_found' : 'unreachable'
}

let planCache: { at: number; plan: PaystackPlan } | null = null
async function loadPlan(): Promise<{ status: BillingStatus; plan: PaystackPlan | null }> {
  if (!billingEnabled()) return { status: 'off', plan: null }
  if (planCache && Date.now() - planCache.at < 60 * 60 * 1000) return { status: 'ok', plan: planCache.plan }
  try {
    const { api, planCode } = client()
    const plan = await api.getPlan(planCode)
    planCache = { at: Date.now(), plan }
    return { status: 'ok', plan }
  } catch (err) {
    const status = failureOf(err)
    logger.error('could not load the Paystack plan', { status, err: String(err) })
    return { status, plan: null }
  }
}

/** The Pro price as configured in Paystack, so the site never shows a price Paystack won't charge. */
export const proPlan = async (): Promise<PaystackPlan | null> => (await loadPlan()).plan
export const billingStatus = async (): Promise<BillingStatus> => (await loadPlan()).status
export const clearPlanCacheForTests = () => { planCache = null }

export function formatPlanPrice(p: Pick<PaystackPlan, 'amount' | 'currency' | 'interval'>) {
  const money = new Intl.NumberFormat('en', { style: 'currency', currency: p.currency, maximumFractionDigits: p.amount % 100 ? 2 : 0 }).format(p.amount / 100)
  const per: Record<string, string> = { daily: 'a day', weekly: 'a week', monthly: 'a month', quarterly: 'every 3 months', biannually: 'every 6 months', annually: 'a year' }
  return `${money} ${per[p.interval] ?? p.interval}`
}

/** Returns the Paystack checkout URL for the user. */
export async function startCheckout(userId: string) {
  const { api, planCode } = client()
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, subscription: true } })
  if (!u) throw new AppError('NOT_FOUND', 'Account not found')
  if (isProActive(u.subscription)) throw new AppError('CONFLICT', 'You already have Pro')
  const plan = await api.getPlan(planCode)
  const reference = `gt-${randomBytes(12).toString('hex')}`
  const r = await api.initialize({
    email: u.email,
    amount: plan.amount, // Paystack uses the plan's amount when a plan is given
    plan: planCode,
    reference,
    callback_url: `${env().NEXT_PUBLIC_APP_URL}/account/billing/callback`,
    metadata: { userId },
  })
  if (!/^https:\/\/([a-z0-9-]+\.)*paystack\.(com|co)\//.test(r.authorization_url)) throw new AppError('CONFLICT', 'Unexpected checkout address from Paystack')
  return r.authorization_url
}

interface Row {
  subscriptionCode: string | null
  emailToken: string | null
  customerCode: string | null
  planCode: string
  status: string
  currentPeriodEnd: Date | null
}

function toRow(s: PaystackSubscription, planCode: string, previousEnd: Date | null): Row {
  const next = s.next_payment_date ? new Date(s.next_payment_date) : null
  return {
    subscriptionCode: s.subscription_code,
    emailToken: s.email_token ?? null,
    customerCode: s.customer?.customer_code ?? null,
    planCode: s.plan?.plan_code ?? planCode,
    status: s.status,
    // A non-renewing subscription has no next payment; it still runs to the end of the paid period.
    currentPeriodEnd: next ?? previousEnd,
  }
}

async function apply(userId: string, row: Row, reason: string) {
  const prev = await prisma.subscription.findUnique({ where: { userId } })
  const saved = await prisma.subscription.upsert({ where: { userId }, update: row, create: { userId, ...row } })
  const plan = isProActive(saved) ? 'PRO' : 'FREE'
  const u = await prisma.user.update({ where: { id: userId }, data: { plan }, select: { plan: true } })
  if (prev?.status !== saved.status || prev?.subscriptionCode !== saved.subscriptionCode) {
    await prisma.auditLog.create({ data: { actorId: null, action: 'BILLING_SYNC', entity: 'User', entityId: userId, diff: JSON.stringify({ reason, from: prev?.status ?? null, to: saved.status, plan: u.plan }) } })
  }
  return saved
}

/** Re-reads one subscription from Paystack and updates the owner's plan. */
export async function syncSubscription(code: string, reason = 'sync') {
  const { api, planCode } = client()
  const s = await api.getSubscription(code)
  if ((s.plan?.plan_code ?? planCode) !== planCode) return null // another product on the same Paystack account
  const existing = await prisma.subscription.findFirst({
    where: { OR: [{ subscriptionCode: code }, ...(s.customer?.customer_code ? [{ customerCode: s.customer.customer_code }] : [])] },
    select: { userId: true, currentPeriodEnd: true },
  })
  const userId = existing?.userId ?? (s.customer?.email ? (await prisma.user.findUnique({ where: { email: s.customer.email.toLowerCase() }, select: { id: true } }))?.id : undefined)
  if (!userId) {
    logger.warn('Paystack subscription has no matching user', { reason })
    return null
  }
  return apply(userId, toRow(s, planCode, existing?.currentPeriodEnd ?? null), reason)
}

/**
 * After checkout: verify the transaction with Paystack, check it belongs to this user and plan,
 * then record the subscription. Safe to call more than once for the same reference.
 */
export async function completeCheckout(reference: string, expectedUserId?: string) {
  if (!/^[A-Za-z0-9._=-]{6,100}$/.test(reference)) throw new AppError('VALIDATION', 'Unknown payment reference')
  const { api, planCode } = client()
  const tx = await api.verify(reference)
  const meta = (tx.metadata && typeof tx.metadata === 'object' ? tx.metadata : {}) as Record<string, unknown>
  const userId = typeof meta.userId === 'string' ? meta.userId : undefined
  if (tx.status !== 'success') throw new AppError('VALIDATION', 'The payment did not go through. You have not been charged for Pro.')
  if (!userId || (expectedUserId && userId !== expectedUserId)) throw new AppError('FORBIDDEN', 'This payment belongs to a different account')

  const subs = tx.customer?.id ? await api.listSubscriptions(tx.customer.id) : []
  const sub = subs.filter((s) => s.plan?.plan_code === planCode).sort((a, b) => (b.status === 'active' ? 1 : 0) - (a.status === 'active' ? 1 : 0))[0]
  if (sub) return apply(userId, toRow(sub, planCode, null), 'checkout')
  // Paystack creates the subscription moments after the first charge; until its webhook
  // arrives, a recent verified payment gives Pro for one period. Old payments never do,
  // so replaying an old success event cannot extend Pro.
  const paidAt = tx.paid_at ? new Date(tx.paid_at).getTime() : NaN
  if (!(Date.now() - paidAt < 2 * DAY)) return null
  return apply(userId, { subscriptionCode: null, emailToken: null, customerCode: tx.customer?.customer_code ?? null, planCode, status: 'active', currentPeriodEnd: new Date(Date.now() + 31 * DAY) }, 'checkout-pending')
}

const SUBSCRIPTION_EVENTS = new Set(['subscription.create', 'subscription.disable', 'subscription.not_renew', 'invoice.create', 'invoice.update', 'invoice.payment_failed'])

/** Handles a verified webhook. Unknown events are ignored. */
export async function handlePaystackEvent(event: { event?: string; data?: Record<string, unknown> }) {
  const data = event.data ?? {}
  if (event.event === 'charge.success') {
    const meta = data.metadata as Record<string, unknown> | undefined
    if (typeof data.reference === 'string' && meta && typeof meta.userId === 'string') return completeCheckout(data.reference)
    return null
  }
  if (event.event && SUBSCRIPTION_EVENTS.has(event.event)) {
    const code = (data.subscription_code ?? (data.subscription as Record<string, unknown> | undefined)?.subscription_code) as string | undefined
    if (code) return syncSubscription(code, event.event)
  }
  return null
}

/** Daily: re-check subscriptions past their period end, in case a webhook was missed. */
export async function resyncDueSubscriptions(now = new Date()) {
  if (!billingEnabled()) return { checked: 0 }
  const due = await prisma.subscription.findMany({
    where: { OR: [{ currentPeriodEnd: { lt: now } }, { subscriptionCode: null, createdAt: { lt: new Date(now.getTime() - DAY) } }], status: { in: [...PRO_STATUSES, 'pending'] } },
    select: { userId: true, subscriptionCode: true, status: true, currentPeriodEnd: true },
    take: 200,
  })
  for (const s of due) {
    try {
      if (s.subscriptionCode) await syncSubscription(s.subscriptionCode, 'daily')
      else await apply(s.userId, { subscriptionCode: null, emailToken: null, customerCode: null, planCode: client().planCode, status: s.status, currentPeriodEnd: s.currentPeriodEnd }, 'daily')
    } catch (err) {
      logger.error('subscription resync failed', { err: String(err) })
    }
  }
  return { checked: due.length }
}

/** Paystack's hosted page where the user can cancel or change their card. */
export async function manageLink(userId: string) {
  const { api } = client()
  const s = await prisma.subscription.findUnique({ where: { userId }, select: { subscriptionCode: true } })
  if (!s?.subscriptionCode) throw new AppError('NOT_FOUND', 'Your subscription is still being set up. Try again in a few minutes.')
  return (await api.manageLink(s.subscriptionCode)).link
}
