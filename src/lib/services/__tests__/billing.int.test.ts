// Integration: Pro billing with a fake Paystack API. Real Prisma on a temp SQLite database.

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import { createHmac } from 'node:crypto'
import type { PrismaClient } from '@prisma/client'
import type { PaystackClient, PaystackSubscription, PaystackTransaction } from '@/lib/billing/paystack'

const DB = `file:./billing-test-${process.pid}.db`
process.env.DATABASE_URL = DB
process.env.PAYSTACK_SECRET_KEY = 'sk_test_fake_key_for_tests'
process.env.PAYSTACK_PLAN_CODE = 'PLN_pro'

let prisma: PrismaClient
let billing: typeof import('../billing')
let paystack: typeof import('@/lib/billing/paystack')

// In-memory Paystack: tests set what the API returns.
const api = {
  tx: new Map<string, PaystackTransaction>(),
  subs: new Map<string, PaystackSubscription>(),
  checkoutUrl: 'https://checkout.paystack.com/abc123',
  initialized: [] as Record<string, unknown>[],
}

beforeAll(async () => {
  execSync('npx prisma db push --skip-generate --accept-data-loss', { env: { ...process.env, DATABASE_URL: DB }, stdio: 'ignore' })
  prisma = (await import('@/lib/db/client')).default
  billing = await import('../billing')
  paystack = await import('@/lib/billing/paystack')
  class FakePaystack extends paystack.PaystackClient {
    constructor() { super('sk_test_fake_key_for_tests', (() => { throw new Error('no network in tests') }) as unknown as typeof fetch) }
    async getPlan() { return { plan_code: 'PLN_pro', name: 'Pro', amount: 500, currency: 'USD', interval: 'monthly' } }
    async initialize(p: Parameters<PaystackClient['initialize']>[0]) { api.initialized.push(p); return { authorization_url: api.checkoutUrl, reference: p.reference } }
    async verify(ref: string) { const t = api.tx.get(ref); if (!t) throw new paystack.PaystackError('not found'); return t }
    async listSubscriptions(customerId: number) { return [...api.subs.values()].filter((s) => s.customer?.id === customerId) }
    async getSubscription(code: string) { const s = api.subs.get(code); if (!s) throw new paystack.PaystackError('not found'); return s }
    async manageLink(code: string) { return { link: `https://paystack.com/manage/subscriptions/${code}` } }
  }
  billing.setPaystackForTests(new FakePaystack())
}, 60_000)

afterAll(async () => {
  await prisma?.$disconnect()
  for (const f of [`billing-test-${process.pid}.db`, `billing-test-${process.pid}.db-journal`]) rmSync(`prisma/${f}`, { force: true })
})

beforeEach(() => { api.checkoutUrl = 'https://checkout.paystack.com/abc123' })

let n = 0
async function newUser() {
  n++
  const u = await prisma.user.create({ data: { email: `pay${n}@t.test` } })
  return { id: u.id, email: u.email, customerId: 1000 + n, customerCode: `CUS_${n}` }
}
const paid = (u: Awaited<ReturnType<typeof newUser>>, ref: string, o: Partial<PaystackTransaction> = {}) =>
  api.tx.set(ref, { status: 'success', reference: ref, amount: 500, currency: 'USD', paid_at: new Date().toISOString(), metadata: { userId: u.id }, customer: { id: u.customerId, customer_code: u.customerCode, email: u.email }, ...o })
const sub = (u: Awaited<ReturnType<typeof newUser>>, code: string, status: string, next: string | null) =>
  api.subs.set(code, { subscription_code: code, email_token: 'tok', status, next_payment_date: next, plan: { plan_code: 'PLN_pro' }, customer: { id: u.customerId, customer_code: u.customerCode, email: u.email } })
const planOf = async (id: string) => (await prisma.user.findUniqueOrThrow({ where: { id } })).plan

describe('Paystack webhook signature', () => {
  it('accepts only the HMAC-SHA512 of the exact body', () => {
    const body = '{"event":"charge.success"}'
    const sig = createHmac('sha512', 'secret').update(body).digest('hex')
    expect(paystack.verifyPaystackSignature(body, sig, 'secret')).toBe(true)
    expect(paystack.verifyPaystackSignature(body + ' ', sig, 'secret')).toBe(false)
    expect(paystack.verifyPaystackSignature(body, sig, 'other')).toBe(false)
    expect(paystack.verifyPaystackSignature(body, null, 'secret')).toBe(false)
    expect(paystack.verifyPaystackSignature(body, 'abc', 'secret')).toBe(false)
  })
})

describe('checkout', () => {
  it('starts checkout with the plan and the user id, and only trusts Paystack URLs', async () => {
    const u = await newUser()
    expect(await billing.startCheckout(u.id)).toBe('https://checkout.paystack.com/abc123')
    expect(api.initialized.at(-1)).toMatchObject({ email: u.email, plan: 'PLN_pro', amount: 500, metadata: { userId: u.id } })
    api.checkoutUrl = 'https://evil.example/pay'
    await expect(billing.startCheckout(u.id)).rejects.toThrow('Unexpected checkout address')
  })

  it('a verified payment with its subscription gives Pro', async () => {
    const u = await newUser()
    paid(u, 'ref-ok-1')
    sub(u, 'SUB_ok1', 'active', new Date(Date.now() + 30 * 86400_000).toISOString())
    const s = await billing.completeCheckout('ref-ok-1', u.id)
    expect(s?.subscriptionCode).toBe('SUB_ok1')
    expect(await planOf(u.id)).toBe('PRO')
    await billing.completeCheckout('ref-ok-1', u.id) // safe to repeat
    expect(await prisma.subscription.count({ where: { userId: u.id } })).toBe(1)
  })

  it('refuses failed payments and payments made for another account', async () => {
    const u = await newUser()
    const other = await newUser()
    paid(u, 'ref-failed', { status: 'failed' })
    await expect(billing.completeCheckout('ref-failed', u.id)).rejects.toThrow('did not go through')
    paid(u, 'ref-mine')
    await expect(billing.completeCheckout('ref-mine', other.id)).rejects.toThrow('different account')
    expect(await planOf(other.id)).toBe('FREE')
  })

  it('before Paystack creates the subscription, a recent payment gives Pro; an old one never does', async () => {
    const u = await newUser()
    paid(u, 'ref-pending')
    expect((await billing.completeCheckout('ref-pending', u.id))?.status).toBe('active')
    expect(await planOf(u.id)).toBe('PRO')

    const v = await newUser()
    paid(v, 'ref-old', { paid_at: new Date(Date.now() - 10 * 86400_000).toISOString() })
    expect(await billing.completeCheckout('ref-old', v.id)).toBeNull()
    expect(await planOf(v.id)).toBe('FREE')
  })
})

describe('webhooks and sync', () => {
  it('cancelling keeps Pro to the end of the paid period, then it ends', async () => {
    const u = await newUser()
    const end = new Date(Date.now() + 10 * 86400_000)
    paid(u, 'ref-cancel')
    sub(u, 'SUB_c', 'active', end.toISOString())
    await billing.completeCheckout('ref-cancel', u.id)

    sub(u, 'SUB_c', 'non-renewing', null) // Paystack drops next_payment_date
    await billing.handlePaystackEvent({ event: 'subscription.not_renew', data: { subscription_code: 'SUB_c' } })
    const row = await prisma.subscription.findUniqueOrThrow({ where: { userId: u.id } })
    expect(row.status).toBe('non-renewing')
    expect(row.currentPeriodEnd?.getTime()).toBe(end.getTime())
    expect(await planOf(u.id)).toBe('PRO')
    expect(billing.isProActive(row, new Date(end.getTime() + 4 * 86400_000))).toBe(false)

    sub(u, 'SUB_c', 'complete', null)
    await billing.handlePaystackEvent({ event: 'subscription.disable', data: { subscription_code: 'SUB_c' } })
    expect(await planOf(u.id)).toBe('FREE')
  })

  it('a replayed "subscription.create" cannot bring back a cancelled subscription', async () => {
    const u = await newUser()
    paid(u, 'ref-replay')
    sub(u, 'SUB_r', 'cancelled', null)
    await billing.completeCheckout('ref-replay', u.id)
    expect(await planOf(u.id)).toBe('FREE')
    // The webhook body claims "active", but the app asks Paystack, which says cancelled.
    await billing.handlePaystackEvent({ event: 'subscription.create', data: { subscription_code: 'SUB_r', status: 'active' } })
    expect(await planOf(u.id)).toBe('FREE')
    await billing.handlePaystackEvent({ event: 'charge.success', data: { reference: 'ref-replay', metadata: { userId: u.id } } })
    expect(await planOf(u.id)).toBe('FREE')
  })

  it('matches a subscription to its user by email when it arrives first, and ignores other products', async () => {
    const u = await newUser()
    sub(u, 'SUB_first', 'active', new Date(Date.now() + 30 * 86400_000).toISOString())
    await billing.handlePaystackEvent({ event: 'subscription.create', data: { subscription_code: 'SUB_first' } })
    expect(await planOf(u.id)).toBe('PRO')

    api.subs.set('SUB_other', { subscription_code: 'SUB_other', status: 'active', plan: { plan_code: 'PLN_something_else' }, customer: { email: 'nobody@t.test' } })
    expect(await billing.handlePaystackEvent({ event: 'subscription.create', data: { subscription_code: 'SUB_other' } })).toBeNull()
  })

  it('payment failures keep Pro during a short grace period', () => {
    const end = new Date('2026-12-01T00:00:00Z')
    expect(billing.isProActive({ status: 'attention', currentPeriodEnd: end }, new Date('2026-12-02T00:00:00Z'))).toBe(true)
    expect(billing.isProActive({ status: 'attention', currentPeriodEnd: end }, new Date('2026-12-05T00:00:00Z'))).toBe(false)
    expect(billing.isProActive({ status: 'cancelled', currentPeriodEnd: null })).toBe(false)
  })

  it('formats the Paystack price', () => {
    expect(billing.formatPlanPrice({ amount: 500, currency: 'USD', interval: 'monthly' })).toBe('$5 a month')
    expect(billing.formatPlanPrice({ amount: 65000, currency: 'KES', interval: 'monthly' }).replace(/\s/g, ' ')).toBe('KES 650 a month')
  })
})
