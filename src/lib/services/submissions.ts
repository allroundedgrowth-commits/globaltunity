// Opportunity submissions (spec 10 R4.1, spec 11 R6). Anyone signed in may propose a listing;
// it is validated with the import schema, stored privately, and published only when an admin
// approves it, at which point it goes through the same importer as every other source.

import { z } from 'zod'
import prisma from '@/lib/db/client'
import { requireAdmin, requireUser } from '@/lib/auth/guards'
import { AppError } from '@/lib/errors'
import { rateLimit } from '@/lib/rate-limit'
import { opportunityInputSchema } from '@/lib/ingest/schema'
import { importOpportunities } from '@/lib/ingest/import'
import { ArraySource } from '@/lib/ingest/json-file-source'
import { organizationForSubmission } from './organizations'

const meta = z.object({
  submitterRole: z.string().trim().max(100).optional().transform((s) => s || null),
  organizationId: z.string().max(40).optional().transform((s) => s || null),
})

export async function submitOpportunity(raw: unknown, rawMeta: unknown) {
  const user = await requireUser()
  if (!(await rateLimit(`submit:${user.id}`, 5, 24 * 60 * 60 * 1000)).ok) throw new AppError('RATE_LIMITED', 'You can submit up to 5 opportunities a day')
  // Submitters cannot choose verification or featuring; those are admin decisions.
  const input = { ...(raw as Record<string, unknown>), verificationStatus: 'UNVERIFIED', isFeatured: false }
  const parsed = opportunityInputSchema.safeParse(input)
  if (!parsed.success) return { ok: false as const, errors: Object.fromEntries(parsed.error.issues.map((i) => [i.path.join('.') || '_', i.message])) }
  const m = meta.parse(rawMeta ?? {})
  // Submitting for an organisation requires membership of it.
  const organizationId = await organizationForSubmission(user.id, m.organizationId)
  const row = await prisma.opportunitySubmission.create({
    data: { userId: user.id, payload: JSON.stringify(input), title: parsed.data.title, submitterRole: m.submitterRole, organizationId },
    select: { id: true },
  })
  return { ok: true as const, id: row.id }
}

export async function listSubmissions(status: 'OPEN' | 'APPROVED' | 'REJECTED' = 'OPEN') {
  await requireAdmin()
  const rows = await prisma.opportunitySubmission.findMany({ where: { status }, orderBy: { createdAt: 'asc' }, include: { user: { select: { email: true } }, organization: { select: { name: true, slug: true, verifiedAt: true } } } })
  return rows.map((r) => ({ ...r, payload: JSON.parse(r.payload) as Record<string, unknown> }))
}

export async function reviewSubmission(id: string, decision: 'APPROVED' | 'REJECTED', note: string) {
  const admin = await requireAdmin()
  const n = z.string().trim().min(3, 'Add a short note').max(1000).safeParse(note)
  if (!n.success) throw new AppError('VALIDATION', n.error.issues[0].message)
  const sub = await prisma.opportunitySubmission.findUnique({ where: { id } })
  if (!sub) throw new AppError('NOT_FOUND', 'Submission not found')
  if (sub.status !== 'OPEN') throw new AppError('CONFLICT', 'This submission was already reviewed')

  let opportunityId: string | null = null
  if (decision === 'APPROVED') {
    const r = await importOpportunities(new ArraySource(`submission:${id}`, [JSON.parse(sub.payload)]))
    if (r.invalid.length) throw new AppError('VALIDATION', `Cannot publish: ${r.invalid.map((i) => `${i.path}: ${i.message}`).join('; ')}`)
    if (!r.created.length) throw new AppError('CONFLICT', 'A listing with this title and provider already exists. Edit that listing instead.')
    opportunityId = (await prisma.opportunity.findUniqueOrThrow({ where: { slug: r.created[0] }, select: { id: true } })).id
    if (sub.organizationId) await prisma.opportunity.update({ where: { id: opportunityId }, data: { organizationId: sub.organizationId } })
  }
  await prisma.$transaction([
    prisma.opportunitySubmission.update({ where: { id }, data: { status: decision, reviewNote: n.data, reviewedBy: admin.id, reviewedAt: new Date(), opportunityId } }),
    prisma.auditLog.create({ data: { actorId: admin.id, action: `SUBMISSION_${decision}`, entity: 'OpportunitySubmission', entityId: id, diff: JSON.stringify({ opportunityId }) } }),
  ])
  return { opportunityId }
}
