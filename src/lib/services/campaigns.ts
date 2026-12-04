// Paid provider application campaigns. Listings and applicant access remain free; paying for
// campaign workflow never writes to opportunity ranking, featuring, verification or matching data.

import { randomBytes } from 'node:crypto'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import prisma from '@/lib/db/client'
import { requireUser } from '@/lib/auth/guards'
import { AppError } from '@/lib/errors'
import { env } from '@/lib/env'
import { rateLimit } from '@/lib/rate-limit'
import { PaystackClient } from '@/lib/billing/paystack'
import { parseOpportunity } from '@/lib/db/opportunities'
import { getProfile } from '@/lib/db/profile'
import { evaluateEligibility } from '@/lib/eligibility/evaluate'

export const CAMPAIGN_PRODUCT = 'FUNDER_APPLICATION_CAMPAIGN_V1'
export const CAMPAIGN_CONSENT = 'campaign-consent-v1'
export const RETENTION_DAYS = 180
const DAY = 86_400_000
const MAX_EXPORT = 5_000

export type CampaignQuestion = { id: string; label: string; type: 'SHORT_TEXT' | 'LONG_TEXT' | 'YES_NO'; required: boolean }
const questionInput = z.object({
  label: z.string().trim().min(3).max(200),
  type: z.enum(['SHORT_TEXT', 'LONG_TEXT', 'YES_NO']),
  required: z.boolean(),
})
const setupSchema = z.object({
  opportunityId: z.string().min(1).max(40),
  title: z.string().trim().min(3).max(160),
  instructions: z.string().trim().max(4_000).optional().transform((v) => v || null),
  opensAt: z.coerce.date(),
  closesAt: z.coerce.date(),
  questions: z.array(questionInput).max(10),
}).superRefine((v, ctx) => {
  if (v.closesAt <= v.opensAt) ctx.addIssue({ code: 'custom', path: ['closesAt'], message: 'Closing date must be after opening date' })
  if (v.closesAt.getTime() - v.opensAt.getTime() > 120 * DAY) ctx.addIssue({ code: 'custom', path: ['closesAt'], message: 'A campaign can run for up to 120 days' })
  if (v.closesAt < new Date()) ctx.addIssue({ code: 'custom', path: ['closesAt'], message: 'Closing date must be in the future' })
})

const audit = (actorId: string | null, action: string, entityId: string, diff?: unknown) =>
  prisma.auditLog.create({ data: { actorId, action, entity: 'ApplicationCampaign', entityId, diff: diff === undefined ? null : JSON.stringify(diff) } })

async function owner(userId: string, organizationId: string) {
  const member = await prisma.organizationMember.findUnique({
    where: { organizationId_userId: { organizationId, userId } }, select: { role: true },
  })
  if (member?.role !== 'OWNER') throw new AppError('NOT_FOUND', 'Campaign not found')
}

async function ownerCampaign(userId: string, campaignId: string) {
  const campaign = await prisma.applicationCampaign.findUnique({
    where: { id: campaignId },
    include: {
      organization: true, opportunity: { include: { category: true } },
      submissions: { orderBy: { submittedAt: 'desc' }, take: MAX_EXPORT, include: { user: { select: { name: true, email: true } } } },
      purchases: { orderBy: { createdAt: 'desc' }, take: 5 },
    },
  })
  if (!campaign) throw new AppError('NOT_FOUND', 'Campaign not found')
  await owner(userId, campaign.organizationId)
  if (!campaign.organization.verifiedAt) throw new AppError('NOT_FOUND', 'Campaign not found')
  return campaign
}

const parseQuestions = (raw: string): CampaignQuestion[] => {
  try { return z.array(questionInput.extend({ id: z.string() })).parse(JSON.parse(raw)) }
  catch { return [] }
}

export function campaignFee() {
  const e = env()
  return e.PAYSTACK_SECRET_KEY && e.PAYSTACK_CAMPAIGN_AMOUNT_MINOR && e.PAYSTACK_CAMPAIGN_CURRENCY
    ? { amountMinor: e.PAYSTACK_CAMPAIGN_AMOUNT_MINOR, currency: e.PAYSTACK_CAMPAIGN_CURRENCY }
    : null
}

export function formatCampaignFee(fee: { amountMinor: number; currency: string }) {
  return new Intl.NumberFormat('en', { style: 'currency', currency: fee.currency, maximumFractionDigits: fee.amountMinor % 100 ? 2 : 0 }).format(fee.amountMinor / 100)
}

export async function campaignSetupData(organizationSlug: string) {
  const user = await requireUser()
  const organization = await prisma.organization.findUnique({
    where: { slug: organizationSlug },
    include: {
      members: { where: { userId: user.id }, select: { role: true } },
      opportunities: { where: { status: 'ACTIVE', verificationStatus: 'VERIFIED' }, orderBy: { title: 'asc' }, select: { id: true, title: true, closingDate: true } },
    },
  })
  if (!organization || organization.members[0]?.role !== 'OWNER') throw new AppError('NOT_FOUND', 'Organisation not found')
  return { organization, fee: campaignFee() }
}

export async function createCampaign(organizationSlug: string, raw: unknown) {
  const user = await requireUser()
  const parsed = setupSchema.safeParse(raw)
  if (!parsed.success) throw new AppError('VALIDATION', parsed.error.issues[0].message)
  if (!(await rateLimit(`campaign:create:${user.id}`, 10, DAY)).ok) throw new AppError('RATE_LIMITED', 'Try again tomorrow')
  const organization = await prisma.organization.findUnique({ where: { slug: organizationSlug }, select: { id: true, verifiedAt: true } })
  if (!organization) throw new AppError('NOT_FOUND', 'Organisation not found')
  await owner(user.id, organization.id)
  if (!organization.verifiedAt) throw new AppError('CONFLICT', 'Globetunity must verify the organisation before it can collect applications')
  const opportunity = await prisma.opportunity.findFirst({
    where: { id: parsed.data.opportunityId, organizationId: organization.id, status: 'ACTIVE', verificationStatus: 'VERIFIED' }, select: { id: true },
  })
  if (!opportunity) throw new AppError('VALIDATION', 'Choose an active, verified listing owned by this organisation')
  const questions: CampaignQuestion[] = parsed.data.questions.map((q, i) => ({ id: `q${i + 1}`, ...q }))
  const campaign = await prisma.$transaction(async (tx) => {
    const existing = await tx.applicationCampaign.findFirst({ where: { opportunityId: opportunity.id, closesAt: { gte: new Date() } }, select: { id: true } })
    if (existing) throw new AppError('CONFLICT', 'This listing already has a current campaign')
    const c = await tx.applicationCampaign.create({
      data: { organizationId: organization.id, opportunityId: opportunity.id, createdByUserId: user.id, title: parsed.data.title, instructions: parsed.data.instructions, opensAt: parsed.data.opensAt, closesAt: parsed.data.closesAt, questionsJson: JSON.stringify(questions), retentionDays: RETENTION_DAYS },
      select: { id: true },
    })
    await tx.auditLog.create({ data: { actorId: user.id, action: 'CAMPAIGN_CREATED', entity: 'ApplicationCampaign', entityId: c.id, diff: JSON.stringify({ questionCount: questions.length }) } })
    return c
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })
  return campaign
}

export async function getOwnerCampaign(campaignId: string) {
  const user = await requireUser()
  const campaign = await ownerCampaign(user.id, campaignId)
  return {
    ...campaign,
    effectiveStatus: campaign.closesAt < new Date() ? 'CLOSED' : campaign.status,
    opportunity: parseOpportunity(campaign.opportunity),
    questions: parseQuestions(campaign.questionsJson),
    submissions: campaign.submissions.map(({ user, ...s }) => {
      const hidden = s.status === 'WITHDRAWN' || s.status === 'PURGED'
      return {
        ...s,
        applicant: hidden ? null : user,
        answers: hidden || !s.answersJson ? null : JSON.parse(s.answersJson) as Record<string, string | boolean>,
        screeningVerdict: hidden ? null : s.screeningVerdict,
        screening: hidden ? [] : JSON.parse(s.screeningJson) as { id: string; criterion: string; verdict: string; message: string }[],
      }
    }),
    fee: campaignFee(),
  }
}

export async function startCampaignCheckout(campaignId: string) {
  const user = await requireUser()
  if (!(await rateLimit(`campaign:checkout:${user.id}`, 10, 60 * 60 * 1000)).ok) throw new AppError('RATE_LIMITED', 'Too many checkout attempts. Try again later.')
  const campaign = await ownerCampaign(user.id, campaignId)
  if (campaign.paidAt) throw new AppError('CONFLICT', 'This campaign is already paid')
  if (campaign.closesAt <= new Date()) throw new AppError('CONFLICT', 'This campaign has already closed; create a new round instead')
  const pending = campaign.purchases.find((p) => p.status === 'PENDING')
  if (pending?.checkoutUrl) return pending.checkoutUrl
  if (pending || campaign.status === 'PAYMENT_PENDING') throw new AppError('CONFLICT', 'Checkout is already starting. Try again in a moment.')
  const fee = campaignFee()
  if (!fee) throw new AppError('CONFLICT', 'Campaign payments are not set up yet')
  if (!campaign.organization.verifiedAt || campaign.opportunity.status !== 'ACTIVE' || campaign.opportunity.verificationStatus !== 'VERIFIED') {
    throw new AppError('CONFLICT', 'The organisation and listing must still be verified before payment')
  }
  const reference = `gc-${randomBytes(12).toString('hex')}`
  const purchase = await prisma.$transaction(async (tx) => {
    const claimed = await tx.applicationCampaign.updateMany({ where: { id: campaignId, status: 'DRAFT', paidAt: null }, data: { status: 'PAYMENT_PENDING' } })
    if (!claimed.count) throw new AppError('CONFLICT', 'Checkout is already starting. Refresh the page.')
    return tx.campaignPurchase.create({ data: { campaignId, initiatedByUserId: user.id, reference, productCode: CAMPAIGN_PRODUCT, amountMinor: fee.amountMinor, currency: fee.currency }, select: { id: true } })
  })
  try {
    const api = new PaystackClient(env().PAYSTACK_SECRET_KEY!)
    const checkout = await api.initializeOneTime({
      email: user.email!, amount: fee.amountMinor, currency: fee.currency, reference,
      callback_url: `${env().NEXT_PUBLIC_APP_URL}/organizations/campaigns/callback`,
      metadata: { billingProduct: CAMPAIGN_PRODUCT, purchaseId: purchase.id, campaignId, organizationId: campaign.organizationId, opportunityId: campaign.opportunityId, initiatedByUserId: user.id },
    })
    if (!/^https:\/\/([a-z0-9-]+\.)*paystack\.(com|co)\//.test(checkout.authorization_url)) throw new AppError('CONFLICT', 'Unexpected checkout address from Paystack')
    await prisma.campaignPurchase.update({ where: { id: purchase.id }, data: { checkoutUrl: checkout.authorization_url } })
    return checkout.authorization_url
  } catch (error) {
    await prisma.$transaction([prisma.campaignPurchase.update({ where: { id: purchase.id }, data: { status: 'FAILED' } }), prisma.applicationCampaign.update({ where: { id: campaignId }, data: { status: 'DRAFT' } })])
    throw error
  }
}

export async function completeCampaignPayment(reference: string, expectedUserId?: string) {
  if (!/^gc-[a-f0-9]{24}$/.test(reference)) throw new AppError('VALIDATION', 'Unknown campaign payment')
  const purchase = await prisma.campaignPurchase.findUnique({
    where: { reference },
    include: { campaign: { include: { organization: { select: { verifiedAt: true } }, opportunity: { select: { status: true, verificationStatus: true } } } } },
  })
  if (!purchase) throw new AppError('NOT_FOUND', 'Campaign payment not found')
  if (expectedUserId) await owner(expectedUserId, purchase.campaign.organizationId)
  if (purchase.status === 'PAID') return purchase.campaignId
  if (purchase.status !== 'PENDING') throw new AppError('CONFLICT', purchase.status === 'NEEDS_REFUND' ? 'This payment needs a manual refund; the campaign was not activated' : 'This checkout can no longer activate the campaign')
  const tx = await new PaystackClient(env().PAYSTACK_SECRET_KEY!).verify(reference)
  const meta = (tx.metadata && typeof tx.metadata === 'object' ? tx.metadata : {}) as Record<string, unknown>
  const exact = purchase.productCode === CAMPAIGN_PRODUCT && tx.status === 'success' && tx.reference === purchase.reference && tx.amount === purchase.amountMinor && tx.currency === purchase.currency
    && meta.billingProduct === CAMPAIGN_PRODUCT && meta.purchaseId === purchase.id && meta.campaignId === purchase.campaignId
    && meta.organizationId === purchase.campaign.organizationId && meta.opportunityId === purchase.campaign.opportunityId
    && meta.initiatedByUserId === purchase.initiatedByUserId
  if (!exact) throw new AppError('VALIDATION', 'Paystack could not verify this campaign purchase')
  const paidAt = tx.paid_at ? new Date(tx.paid_at) : new Date()
  const canActivate = !Number.isNaN(paidAt.getTime()) && purchase.campaign.closesAt >= new Date()
    && !!purchase.campaign.organization.verifiedAt && purchase.campaign.opportunity.status === 'ACTIVE' && purchase.campaign.opportunity.verificationStatus === 'VERIFIED'
  if (!canActivate) {
    const changed = await prisma.campaignPurchase.updateMany({ where: { id: purchase.id, status: 'PENDING' }, data: { status: 'NEEDS_REFUND', paidAt } })
    if (changed.count) await audit(expectedUserId ?? null, 'CAMPAIGN_PAYMENT_NEEDS_REFUND', purchase.campaignId, { purchaseId: purchase.id })
    throw new AppError('CONFLICT', 'The campaign or listing changed before payment completed. The campaign was not activated; refund this charge in Paystack.')
  }
  const outcome = await prisma.$transaction(async (db) => {
    const claimed = await db.campaignPurchase.updateMany({ where: { id: purchase.id, status: 'PENDING' }, data: { status: 'PAID', paidAt } })
    if (!claimed.count) {
      const current = await db.campaignPurchase.findUniqueOrThrow({ where: { id: purchase.id }, select: { status: true, campaign: { select: { activePurchaseId: true } } } })
      if (current.status === 'PAID' && current.campaign.activePurchaseId === purchase.id) return 'ACTIVE'
      if (current.status === 'NEEDS_REFUND' || current.status === 'DUPLICATE') return current.status
      return 'REPLAY_PENDING'
    }
    const activated = await db.applicationCampaign.updateMany({
      where: { id: purchase.campaignId, paidAt: null, closesAt: { gte: new Date() }, organization: { verifiedAt: { not: null } }, opportunity: { status: 'ACTIVE', verificationStatus: 'VERIFIED' } },
      data: { status: 'ACTIVE', paidAt, activePurchaseId: purchase.id },
    })
    if (!activated.count) {
      const current = await db.applicationCampaign.findUniqueOrThrow({ where: { id: purchase.campaignId }, select: { paidAt: true } })
      const status = current.paidAt ? 'DUPLICATE' : 'NEEDS_REFUND'
      await db.campaignPurchase.update({ where: { id: purchase.id }, data: { status } })
      await db.auditLog.create({ data: { actorId: expectedUserId ?? null, action: status === 'DUPLICATE' ? 'CAMPAIGN_DUPLICATE_CHARGE' : 'CAMPAIGN_PAYMENT_NEEDS_REFUND', entity: 'ApplicationCampaign', entityId: purchase.campaignId, diff: JSON.stringify({ purchaseId: purchase.id }) } })
      return status
    }
    await db.auditLog.create({ data: { actorId: expectedUserId ?? null, action: 'CAMPAIGN_PAID', entity: 'ApplicationCampaign', entityId: purchase.campaignId, diff: JSON.stringify({ purchaseId: purchase.id, amountMinor: purchase.amountMinor, currency: purchase.currency }) } })
    return 'ACTIVE'
  })
  if (outcome === 'REPLAY_PENDING') throw new AppError('CONFLICT', 'Payment verification is still completing. Refresh in a moment.')
  if (outcome === 'DUPLICATE') throw new AppError('CONFLICT', 'This was a duplicate charge. The first payment activated the campaign; refund this charge in Paystack.')
  if (outcome === 'NEEDS_REFUND') throw new AppError('CONFLICT', 'The organisation, listing or closing date changed during payment. Refund this charge in Paystack.')
  return purchase.campaignId
}

export async function handleCampaignPaystackEvent(event: { event?: string; data?: Record<string, unknown> }) {
  const data = event.data ?? {}
  if (event.event === 'charge.dispute.create' || event.event === 'refund.processed') {
    const nested = data.transaction as Record<string, unknown> | undefined
    const reference = typeof data.reference === 'string' ? data.reference : typeof nested?.reference === 'string' ? nested.reference : null
    if (!reference) return false
    const purchase = await prisma.campaignPurchase.findUnique({ where: { reference }, select: { id: true, campaignId: true, productCode: true, status: true } })
    if (!purchase || purchase.productCode !== CAMPAIGN_PRODUCT) return false
    const status = event.event === 'refund.processed' ? 'REFUNDED' : 'DISPUTED'
    await prisma.$transaction(async (tx) => {
      // Refund is terminal. A dispute only moves the activating PAID purchase; stale
      // or concurrent duplicates make no change and therefore add no second audit row.
      const changed = await tx.campaignPurchase.updateMany({
        where: event.event === 'refund.processed' ? { id: purchase.id, status: { not: 'REFUNDED' } } : { id: purchase.id, status: 'PAID' },
        data: { status },
      })
      if (!changed.count) return
      await tx.applicationCampaign.updateMany({ where: { id: purchase.campaignId, activePurchaseId: purchase.id }, data: { status: 'CLOSED' } })
      await tx.auditLog.create({ data: { actorId: null, action: `CAMPAIGN_PAYMENT_${status}`, entity: 'ApplicationCampaign', entityId: purchase.campaignId, diff: JSON.stringify({ purchaseId: purchase.id }) } })
    })
    return true
  }
  if (event.event !== 'charge.success') return false
  const meta = data.metadata as Record<string, unknown> | undefined
  if (meta?.billingProduct !== CAMPAIGN_PRODUCT || typeof data.reference !== 'string') return false
  try {
    await completeCampaignPayment(data.reference)
  } catch (error) {
    // Paystack should not retry a charge we deliberately quarantined for a manual refund.
    const p = await prisma.campaignPurchase.findUnique({ where: { reference: data.reference }, select: { status: true } })
    if (p?.status !== 'NEEDS_REFUND' && p?.status !== 'DUPLICATE') throw error
  }
  return true
}

export async function activeCampaignForOpportunity(opportunityId: string, now = new Date()) {
  const c = await prisma.applicationCampaign.findFirst({
    where: { opportunityId, status: 'ACTIVE', paidAt: { not: null }, opensAt: { lte: now }, closesAt: { gte: now }, organization: { verifiedAt: { not: null } }, opportunity: { status: 'ACTIVE', verificationStatus: 'VERIFIED' } },
    include: { organization: { select: { name: true, verifiedAt: true } } },
  })
  return c ? { id: c.id, title: c.title, closesAt: c.closesAt, organization: c.organization } : null
}

export async function publicCampaign(campaignId: string) {
  const user = await requireUser()
  const now = new Date()
  const campaign = await prisma.applicationCampaign.findFirst({
    where: { id: campaignId, status: 'ACTIVE', paidAt: { not: null }, opensAt: { lte: now }, closesAt: { gte: now }, organization: { verifiedAt: { not: null } }, opportunity: { status: 'ACTIVE', verificationStatus: 'VERIFIED' } },
    include: { organization: { select: { name: true, slug: true } }, opportunity: { include: { category: true } }, submissions: { where: { userId: user.id }, select: { id: true, status: true } } },
  })
  if (!campaign) throw new AppError('NOT_FOUND', 'Application campaign not found')
  return { ...campaign, opportunity: parseOpportunity(campaign.opportunity), questions: parseQuestions(campaign.questionsJson), existing: campaign.submissions[0] ?? null }
}

function validateAnswers(questions: CampaignQuestion[], raw: unknown) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new AppError('VALIDATION', 'Complete the application form')
  const input = raw as Record<string, unknown>, answers: Record<string, string | boolean> = {}
  for (const q of questions) {
    const value = input[q.id]
    if (q.type === 'YES_NO') {
      if (value === true || value === false) answers[q.id] = value
      else if (q.required) throw new AppError('VALIDATION', `Answer “${q.label}”`)
    } else {
      const text = typeof value === 'string' ? value.trim() : ''
      const max = q.type === 'LONG_TEXT' ? 4_000 : 500
      if (q.required && !text) throw new AppError('VALIDATION', `Answer “${q.label}”`)
      if (text.length > max) throw new AppError('VALIDATION', `“${q.label}” is too long`)
      if (text) answers[q.id] = text
    }
  }
  return answers
}

export async function submitCampaignApplication(campaignId: string, rawAnswers: unknown, consent: unknown) {
  const user = await requireUser()
  if (consent !== true) throw new AppError('VALIDATION', 'Confirm the application privacy notice')
  if (!(await rateLimit(`campaign:apply:${user.id}`, 10, DAY)).ok) throw new AppError('RATE_LIMITED', 'Try again tomorrow')
  const campaign = await publicCampaign(campaignId)
  if (campaign.existing) throw new AppError('CONFLICT', 'You already applied to this campaign')
  const answers = validateAnswers(campaign.questions, rawAnswers)
  const profile = await getProfile(user.id)
  if (!profile) throw new AppError('VALIDATION', 'Complete your profile before applying')
  const criteria = evaluateEligibility(campaign.opportunity, profile, new Date())
  const relevant = criteria.filter((c) => c.verdict !== 'NOT_STATED').map((c) => ({
    id: c.id,
    criterion: c.id,
    verdict: c.verdict,
    // Provider-safe by design: do not copy age, country, GPA, education or experience values.
    message: c.verdict === 'PASS' ? 'The profile meets this stated criterion'
      : c.verdict === 'FAIL' ? 'The profile may not meet this stated criterion'
        : 'There is not enough comparable information to confirm this criterion',
  }))
  const verdict = relevant.some((c) => c.verdict === 'FAIL') ? 'NOT_ELIGIBLE' : relevant.some((c) => c.verdict === 'UNKNOWN') ? 'ELIGIBILITY_UNKNOWN' : 'ELIGIBLE'
  const purgeAt = new Date(campaign.closesAt.getTime() + campaign.retentionDays * DAY)
  const submission = await prisma.campaignSubmission.create({ data: { campaignId, userId: user.id, answersJson: JSON.stringify(answers), screeningVerdict: verdict, screeningJson: JSON.stringify(relevant), consentVersion: campaign.consentVersion, purgeAt }, select: { id: true } })
  await audit(user.id, 'CAMPAIGN_APPLICATION_SUBMITTED', campaignId, { submissionId: submission.id, screeningVerdict: verdict })
  return submission
}

export async function applicantSubmission(submissionId: string) {
  const user = await requireUser()
  const s = await prisma.campaignSubmission.findFirst({ where: { id: submissionId, userId: user.id }, include: { campaign: { include: { organization: { select: { name: true } }, opportunity: { select: { title: true, slug: true } } } } } })
  if (!s) throw new AppError('NOT_FOUND', 'Application not found')
  return { ...s, screening: JSON.parse(s.screeningJson) as { id: string; verdict: string; message: string }[] }
}

export async function withdrawCampaignApplication(submissionId: string) {
  const user = await requireUser()
  const s = await prisma.campaignSubmission.findFirst({ where: { id: submissionId, userId: user.id }, select: { campaignId: true, status: true } })
  if (!s) throw new AppError('NOT_FOUND', 'Application not found')
  const changed = await prisma.campaignSubmission.updateMany({
    where: { id: submissionId, userId: user.id, status: { notIn: ['WITHDRAWN', 'PURGED'] } },
    data: { status: 'WITHDRAWN', answersJson: null, screeningJson: '[]', decisionNote: null, reviewedAt: null, reviewedBy: null, withdrawnAt: new Date() },
  })
  if (!changed.count) return
  await audit(user.id, 'CAMPAIGN_APPLICATION_WITHDRAWN', s.campaignId, { submissionId })
}

const decisions = ['IN_REVIEW', 'SHORTLISTED', 'DECLINED'] as const
export async function decideCampaignSubmission(campaignId: string, submissionId: string, status: string, note: string) {
  const user = await requireUser()
  await ownerCampaign(user.id, campaignId)
  if (!decisions.includes(status as typeof decisions[number])) throw new AppError('VALIDATION', 'Unknown decision')
  const n = z.string().trim().max(1_000).safeParse(note)
  if (!n.success) throw new AppError('VALIDATION', 'Decision note is too long')
  const changed = await prisma.campaignSubmission.updateMany({
    where: { id: submissionId, campaignId, status: { notIn: ['WITHDRAWN', 'PURGED'] } },
    data: { status, decisionNote: n.data || null, reviewedAt: new Date(), reviewedBy: user.id },
  })
  if (!changed.count) throw new AppError('CONFLICT', 'The applicant withdrew before this decision was saved')
  await audit(user.id, 'CAMPAIGN_APPLICATION_DECIDED', campaignId, { submissionId, status })
}

const csvCell = (value: unknown) => {
  let text = String(value ?? '').replace(/\r?\n/g, ' ')
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

export async function campaignCsv(campaignId: string) {
  const user = await requireUser()
  const c = await ownerCampaign(user.id, campaignId)
  const questions = parseQuestions(c.questionsJson)
  const headers = ['Submitted at', 'Applicant name', 'Applicant email', 'Screening', 'Decision', ...questions.map((q) => q.label)]
  const rows = c.submissions.filter((s) => s.status !== 'WITHDRAWN' && s.status !== 'PURGED').map((s) => {
    const answers = s.answersJson ? JSON.parse(s.answersJson) as Record<string, unknown> : {}
    return [s.submittedAt.toISOString(), s.user.name ?? '', s.user.email, s.screeningVerdict, s.status, ...questions.map((q) => answers[q.id] ?? '')]
  })
  await audit(user.id, 'CAMPAIGN_APPLICATIONS_EXPORTED', campaignId, { rows: rows.length })
  return [headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

export async function purgeExpiredCampaignData(now = new Date()) {
  const due = await prisma.campaignSubmission.findMany({ where: { purgeAt: { lt: now }, status: { notIn: ['PURGED', 'WITHDRAWN'] } }, select: { id: true, campaignId: true } })
  if (!due.length) return { purged: 0 }
  await prisma.$transaction(async (tx) => {
    await tx.campaignSubmission.updateMany({ where: { id: { in: due.map((d) => d.id) } }, data: { status: 'PURGED', answersJson: null, screeningJson: '[]', decisionNote: null } })
    for (const campaignId of new Set(due.map((d) => d.campaignId))) await tx.auditLog.create({ data: { actorId: null, action: 'CAMPAIGN_DATA_PURGED', entity: 'ApplicationCampaign', entityId: campaignId, diff: JSON.stringify({ count: due.filter((d) => d.campaignId === campaignId).length }) } })
  })
  return { purged: due.length }
}
