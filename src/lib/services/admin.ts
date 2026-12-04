// Admin operations (spec 10). Every exported function starts with a role check that
// re-reads the role from the database, so a missed middleware rule still fails closed.

import { z } from 'zod'
import type { Prisma } from '@prisma/client'
import prisma from '@/lib/db/client'
import { markExpired, parseOpportunity } from '@/lib/db/opportunities'
import { requireAdmin, requireRole } from '@/lib/auth/guards'
import { AppError } from '@/lib/errors'
import { opportunityInputSchema, type OpportunityInput } from '@/lib/ingest/schema'
import { contentHash, dedupeKey, slugFrom, urlKey } from '@/lib/ingest/keys'
import { freshnessOf } from '@/lib/curation/freshness'

const json = (v: unknown[] | null) => (v === null ? null : JSON.stringify(v))

async function audit(tx: Prisma.TransactionClient, actorId: string, action: string, entity: string, entityId: string, diff?: unknown) {
  await tx.auditLog.create({ data: { actorId, action, entity, entityId, diff: diff === undefined ? null : JSON.stringify(diff) } })
}

/** Fields whose change invalidates an admin's verification (spec 10 R3.2). */
const VERIFIED_FIELDS = [
  'eligibleCountries', 'eligibleCitizenship', 'excludedCountries', 'excludedCitizenship', 'countryMatch',
  'minEducationLevel', 'maxEducationLevel', 'minAge', 'maxAge', 'minExperience', 'gpaRequirement', 'gpaScale',
  'requiredFields', 'requiredSkills', 'otherRequirements', 'eligibilityNotes', 'applicationRequirements',
  'openingDate', 'closingDate', 'applicationUrl', 'fundingType', 'fundingAmount', 'fundingCurrency', 'applicationCycle',
] as const

// Admins use the same schema as imports: a deadline or amount still needs a recorded
// source, and VERIFIED can only be set through verifyOpportunity().
export const adminOpportunitySchema = opportunityInputSchema

function toRow(o: OpportunityInput, categoryId: string) {
  const { category: _c, slug: _s, ...rest } = o
  return {
    ...rest,
    categoryId,
    eligibleCountries: json(o.eligibleCountries),
    eligibleCitizenship: json(o.eligibleCitizenship),
    excludedCountries: json(o.excludedCountries),
    excludedCitizenship: json(o.excludedCitizenship),
    requiredFields: json(o.requiredFields),
    requiredSkills: json(o.requiredSkills),
    status: o.closingDate && o.closingDate < new Date() ? 'EXPIRED' : 'ACTIVE',
  }
}

async function categoryId(slug: string) {
  const c = await prisma.opportunityCategory.findUnique({ where: { slug }, select: { id: true } })
  if (!c) throw new AppError('VALIDATION', `Unknown category "${slug}"`)
  return c.id
}

export type SaveResult = { ok: true; id: string; slug: string; reverify: boolean } | { ok: false; errors: Record<string, string> }

const issues = (e: z.ZodError) => Object.fromEntries(e.issues.map((i) => [i.path.join('.') || '_', i.message]))

export async function createOpportunity(raw: unknown): Promise<SaveResult> {
  const admin = await requireAdmin()
  const parsed = adminOpportunitySchema.safeParse(raw)
  if (!parsed.success) return { ok: false, errors: issues(parsed.error) }
  const o = parsed.data
  const key = dedupeKey(o.title, o.providerName)
  if (await prisma.opportunity.findUnique({ where: { dedupeKey: key }, select: { id: true } })) {
    return { ok: false, errors: { title: 'An opportunity with this title and provider already exists' } }
  }
  let slug = o.slug ?? slugFrom(o.title)
  for (let n = 2; await prisma.opportunity.findUnique({ where: { slug }, select: { id: true } }); n++) slug = `${o.slug ?? slugFrom(o.title)}-${n}`

  const row = toRow(o, await categoryId(o.category))
  const created = await prisma.$transaction(async (tx) => {
    const r = await tx.opportunity.create({ data: { ...row, slug, dedupeKey: key, contentHash: contentHash(row), createdBy: admin.id }, select: { id: true, slug: true } })
    await audit(tx, admin.id, 'CREATE', 'Opportunity', r.id)
    return r
  })
  return { ok: true, ...created, reverify: false }
}

export async function updateOpportunity(id: string, raw: unknown): Promise<SaveResult> {
  const admin = await requireAdmin()
  const before = await prisma.opportunity.findUnique({ where: { id } })
  if (!before) throw new AppError('NOT_FOUND', 'Opportunity not found')
  const parsed = adminOpportunitySchema.safeParse(raw)
  if (!parsed.success) return { ok: false, errors: issues(parsed.error) }
  const o = parsed.data
  const key = dedupeKey(o.title, o.providerName)
  const clash = await prisma.opportunity.findUnique({ where: { dedupeKey: key }, select: { id: true } })
  if (clash && clash.id !== id) return { ok: false, errors: { title: 'Another opportunity has this title and provider' } }

  const derivedRow = toRow(o, await categoryId(o.category))
  // Lifecycle changes use archive/restore actions. Ordinary edits must never
  // silently restore an archived or expired record.
  const { status: _derivedStatus, ...row } = derivedRow
  const changed = Object.keys(row).filter((k) => JSON.stringify((row as Record<string, unknown>)[k]) !== JSON.stringify((before as Record<string, unknown>)[k]))
  const reverify = before.verificationStatus === 'VERIFIED' && changed.some((k) => (VERIFIED_FIELDS as readonly string[]).includes(k))
  // An admin may not set VERIFIED through the edit form; keep the stored status unless it must reset.
  // Archived/expired records also keep their lifecycle verification state until Restore is used.
  const lifecycleLocked = before.status === 'ARCHIVED' || before.status === 'EXPIRED'
  const verificationStatus = lifecycleLocked ? before.verificationStatus : reverify ? 'PENDING' : before.verificationStatus === 'VERIFIED' ? 'VERIFIED' : row.verificationStatus

  await prisma.$transaction(async (tx) => {
    await tx.opportunity.update({
      where: { id },
      data: { ...row, verificationStatus, dedupeKey: key, contentHash: contentHash(row), ...(reverify ? { lastVerifiedAt: null, verifiedBy: null } : {}) },
    })
    await audit(tx, admin.id, 'UPDATE', 'Opportunity', id, { changed, reverify })
  })
  return { ok: true, id, slug: before.slug, reverify }
}

const verifySchema = z.object({
  sourceUrl: z.string().trim().url().refine((u) => u.startsWith('https://'), 'Only https:// links'),
  confirm: z.literal(true, { error: 'Confirm you checked each listed field against the source' }),
})

export async function verifyOpportunity(id: string, raw: unknown) {
  const admin = await requireAdmin()
  const parsed = verifySchema.safeParse(raw)
  if (!parsed.success) throw new AppError('VALIDATION', parsed.error.issues[0].message)
  const o = await prisma.opportunity.findUnique({ where: { id }, select: { status: true, applicationUrl: true } })
  if (!o) throw new AppError('NOT_FOUND', 'Opportunity not found')
  if (o.status !== 'ACTIVE') throw new AppError('VALIDATION', 'Only active listings can be verified')
  const now = new Date()
  await prisma.$transaction(async (tx) => {
    await tx.opportunity.update({
      where: { id },
      data: { verificationStatus: 'VERIFIED', verifiedBy: admin.id, lastVerifiedAt: now, sourceUrl: parsed.data.sourceUrl, sourceCheckedAt: now },
    })
    await audit(tx, admin.id, 'VERIFY', 'Opportunity', id, { sourceUrl: parsed.data.sourceUrl })
  })
}

/** Archive keeps user data intact. Hard delete is allowed only when no user data references the record. */
export async function archiveOpportunity(id: string) {
  const admin = await requireAdmin()
  await prisma.$transaction(async (tx) => {
    await tx.opportunity.update({ where: { id }, data: { status: 'ARCHIVED', verificationStatus: 'ARCHIVED' } })
    await audit(tx, admin.id, 'ARCHIVE', 'Opportunity', id)
  })
}

export async function deleteOpportunity(id: string) {
  const admin = await requireAdmin()
  const [apps, saved] = await Promise.all([
    prisma.application.count({ where: { opportunityId: id } }),
    prisma.savedOpportunity.count({ where: { opportunityId: id } }),
  ])
  if (apps + saved > 0) throw new AppError('CONFLICT', `Users have saved or are tracking this listing (${saved} saved, ${apps} tracked). Archive it instead.`)
  await prisma.$transaction(async (tx) => {
    await tx.opportunity.delete({ where: { id } })
    await audit(tx, admin.id, 'DELETE', 'Opportunity', id)
  })
}

export async function runExpiry() {
  const admin = await requireAdmin()
  const ids = await markExpired()
  await prisma.auditLog.create({ data: { actorId: admin.id, action: 'RUN_EXPIRY', entity: 'Opportunity', entityId: '*', diff: JSON.stringify({ count: ids.length }) } })
  return ids.length
}

// ── Reports ───────────────────────────────────────────────────────────────────

export async function listReports(status: 'OPEN' | 'RESOLVED' | 'REJECTED' = 'OPEN') {
  await requireAdmin()
  return prisma.opportunityReport.findMany({
    where: { status }, orderBy: { createdAt: 'asc' },
    include: { opportunity: { select: { id: true, title: true, slug: true } }, user: { select: { email: true } } },
  })
}

export async function resolveReport(id: string, outcome: 'RESOLVED' | 'REJECTED', resolution: string) {
  const admin = await requireAdmin()
  const note = z.string().trim().min(3, 'Add a short note').max(1000).safeParse(resolution)
  if (!note.success) throw new AppError('VALIDATION', note.error.issues[0].message)
  await prisma.$transaction(async (tx) => {
    await tx.opportunityReport.update({ where: { id }, data: { status: outcome, resolution: note.data, resolvedBy: admin.id, resolvedAt: new Date() } })
    await audit(tx, admin.id, `REPORT_${outcome}`, 'OpportunityReport', id)
  })
}

// ── Duplicates and data quality ─────────────────────────────────────────────

export async function findDuplicates() {
  await requireAdmin()
  const rows = await prisma.opportunity.findMany({ where: { status: { not: 'ARCHIVED' } }, select: { id: true, slug: true, title: true, providerName: true, applicationUrl: true } })
  const byUrl = new Map<string, typeof rows>()
  for (const r of rows) byUrl.set(urlKey(r.applicationUrl), [...(byUrl.get(urlKey(r.applicationUrl)) ?? []), r])
  const dismissed = new Set((await prisma.auditLog.findMany({ where: { action: 'DUPLICATE_DISMISSED' }, select: { entityId: true } })).map((x) => x.entityId))
  return [...byUrl.entries()]
    .filter(([key, g]) => g.length > 1 && !dismissed.has(key))
    .map(([key, items]) => ({ key, reason: 'Same application URL', items }))
}

export async function dismissDuplicate(key: string) {
  const admin = await requireAdmin()
  await prisma.auditLog.create({ data: { actorId: admin.id, action: 'DUPLICATE_DISMISSED', entity: 'DuplicateGroup', entityId: key } })
}

const STALE_DAYS = 90

export async function qualityOverview(now = new Date()) {
  await requireAdmin()
  const stale = new Date(now.getTime() - STALE_DAYS * 86_400_000)
  const active = { status: 'ACTIVE' }
  const [byVerification, missingDeadline, missingSource, staleVerified, pastDue, openReports, total] = await Promise.all([
    prisma.opportunity.groupBy({ by: ['verificationStatus'], _count: true }),
    prisma.opportunity.count({ where: { ...active, closingDate: null, applicationCycle: { notIn: ['ROLLING', 'CLOSED'] } } }),
    prisma.opportunity.count({ where: { ...active, sourceUrl: null } }),
    prisma.opportunity.count({ where: { ...active, verificationStatus: 'VERIFIED', lastVerifiedAt: { lt: stale } } }),
    prisma.opportunity.count({ where: { ...active, closingDate: { lt: now } } }),
    prisma.opportunityReport.count({ where: { status: 'OPEN' } }),
    prisma.opportunity.count(),
  ])
  return {
    total,
    byVerification: Object.fromEntries(byVerification.map((g) => [g.verificationStatus, g._count])) as Record<string, number>,
    missingDeadline, missingSource, staleVerified, pastDue, openReports, staleDays: STALE_DAYS,
  }
}

export type AdminOpportunityFilter = {
  q?: string
  verification?: string
  status?: string
  category?: string
  attention?: 'REPORTS' | 'MISSING_SOURCE' | 'BROKEN_LINK' | 'CLOSING_SOON' | 'STALE'
  sort?: 'UPDATED' | 'CLOSING' | 'STALE' | 'TITLE'
}

export async function listOpportunitiesForAdmin(filter: AdminOpportunityFilter) {
  await requireAdmin()
  const now = new Date()
  const staleBefore = new Date(now.getTime() - STALE_DAYS * 86_400_000)
  const attention: Prisma.OpportunityWhereInput =
    filter.attention === 'REPORTS' ? { reports: { some: { status: 'OPEN' } } }
      : filter.attention === 'MISSING_SOURCE' ? { sourceUrl: null }
        : filter.attention === 'BROKEN_LINK' ? { linkStatus: 'BROKEN' }
          : filter.attention === 'CLOSING_SOON' ? { status: 'ACTIVE', closingDate: { gte: now, lte: new Date(now.getTime() + 14 * 86_400_000) } }
            : filter.attention === 'STALE' ? { OR: [{ sourceCheckedAt: null }, { sourceCheckedAt: { lt: staleBefore } }] }
              : {}
  const orderBy: Prisma.OpportunityOrderByWithRelationInput[] =
    filter.sort === 'CLOSING' ? [{ closingDate: 'asc' }, { updatedAt: 'desc' }]
      : filter.sort === 'STALE' ? [{ sourceCheckedAt: 'asc' }, { updatedAt: 'desc' }]
        : filter.sort === 'TITLE' ? [{ title: 'asc' }]
          : [{ updatedAt: 'desc' }]
  const rows = await prisma.opportunity.findMany({
    where: {
      AND: [attention],
      ...(filter.q ? { OR: [{ title: { contains: filter.q } }, { providerName: { contains: filter.q } }, { category: { name: { contains: filter.q } } }] } : {}),
      ...(filter.verification ? { verificationStatus: filter.verification } : {}),
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.category ? { category: { slug: filter.category } } : {}),
    },
    include: { category: true, _count: { select: { reports: { where: { status: 'OPEN' } } } } },
    orderBy,
  })
  return rows.map((r) => ({ ...parseOpportunity(r), openReports: r._count.reports, freshness: freshnessOf(r) }))
}

export async function getOpportunityForAdmin(id: string) {
  await requireAdmin()
  const r = await prisma.opportunity.findUnique({ where: { id }, include: { category: true } })
  return r ? parseOpportunity(r) : null
}

export async function auditFor(entityId: string) {
  await requireAdmin()
  return prisma.auditLog.findMany({ where: { entityId }, orderBy: { createdAt: 'desc' }, take: 20 })
}

// ── Categories ──────────────────────────────────────────────────────────────

const categorySchema = z.object({
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Lowercase letters, numbers and hyphens').max(60),
  name: z.string().trim().min(2).max(80),
  icon: z.string().trim().max(8).optional().transform((s) => s || null),
  isActive: z.boolean(),
  sortOrder: z.coerce.number().int().min(0).max(999),
})

export async function listCategories() {
  await requireAdmin()
  return prisma.opportunityCategory.findMany({ orderBy: { sortOrder: 'asc' }, include: { _count: { select: { opportunities: true } } } })
}

export async function saveCategory(id: string | null, raw: unknown) {
  const admin = await requireAdmin()
  const parsed = categorySchema.safeParse(raw)
  if (!parsed.success) throw new AppError('VALIDATION', parsed.error.issues[0].message)
  const clash = await prisma.opportunityCategory.findUnique({ where: { slug: parsed.data.slug }, select: { id: true } })
  if (clash && clash.id !== id) throw new AppError('CONFLICT', 'That slug is already used')
  await prisma.$transaction(async (tx) => {
    const r = id
      ? await tx.opportunityCategory.update({ where: { id }, data: parsed.data })
      : await tx.opportunityCategory.create({ data: parsed.data })
    await audit(tx, admin.id, id ? 'UPDATE' : 'CREATE', 'OpportunityCategory', r.id)
  })
}

// ── Users and roles ─────────────────────────────────────────────────────────

export async function listUsers(q?: string) {
  await requireRole('SUPER_ADMIN')
  return prisma.user.findMany({
    where: q ? { OR: [{ email: { contains: q } }, { name: { contains: q } }] } : {},
    select: { id: true, name: true, email: true, role: true, createdAt: true },
    orderBy: { createdAt: 'desc' }, take: 100,
  })
}

const ROLES = ['USER', 'ADMIN', 'SUPER_ADMIN'] as const

export async function setRole(userId: string, role: string) {
  const actor = await requireRole('SUPER_ADMIN')
  if (!ROLES.includes(role as (typeof ROLES)[number])) throw new AppError('VALIDATION', 'Unknown role')
  await prisma.$transaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id: userId }, select: { role: true } })
    if (!target) throw new AppError('NOT_FOUND', 'User not found')
    if (target.role === 'SUPER_ADMIN' && role !== 'SUPER_ADMIN') {
      const supers = await tx.user.count({ where: { role: 'SUPER_ADMIN' } })
      if (supers <= 1) throw new AppError('CONFLICT', 'There must be at least one super admin')
    }
    if (target.role === role) return
    // Revoke existing JWTs so middleware and navigation cannot retain the old role.
    // The user signs in again and receives the current database role.
    await tx.user.update({ where: { id: userId }, data: { role, sessionVersion: { increment: 1 } } })
    await audit(tx, actor.id, 'SET_ROLE', 'User', userId, { from: target.role, to: role })
  })
}

/** Archives a bounded selection. Permanent deletion intentionally remains single-record only. */
export async function bulkArchiveOpportunities(rawIds: unknown) {
  const admin = await requireAdmin()
  const parsed = z.array(z.string().min(1).max(40)).min(1).max(50).safeParse(rawIds)
  if (!parsed.success) throw new AppError('VALIDATION', 'Select between 1 and 50 listings')
  const ids = [...new Set(parsed.data)]
  const rows = await prisma.opportunity.findMany({ where: { id: { in: ids }, status: { not: 'ARCHIVED' } }, select: { id: true } })
  if (!rows.length) throw new AppError('NOT_FOUND', 'None of the selected listings can be archived')
  await prisma.$transaction(async (tx) => {
    await tx.opportunity.updateMany({ where: { id: { in: rows.map((r) => r.id) } }, data: { status: 'ARCHIVED', verificationStatus: 'ARCHIVED' } })
    for (const row of rows) await audit(tx, admin.id, 'ARCHIVE', 'Opportunity', row.id, { bulk: true })
  })
  return { archived: rows.length, skipped: ids.length - rows.length }
}

/** Restores a bounded selection for review; expired deadlines remain expired. */
export async function bulkRestoreOpportunities(rawIds: unknown) {
  const admin = await requireAdmin()
  const parsed = z.array(z.string().min(1).max(40)).min(1).max(50).safeParse(rawIds)
  if (!parsed.success) throw new AppError('VALIDATION', 'Select between 1 and 50 listings')
  const ids = [...new Set(parsed.data)]
  const rows = await prisma.opportunity.findMany({ where: { id: { in: ids }, status: { in: ['ARCHIVED', 'EXPIRED'] } }, select: { id: true, closingDate: true } })
  if (!rows.length) throw new AppError('NOT_FOUND', 'None of the selected listings can be restored')
  const now = new Date()
  await prisma.$transaction(async (tx) => {
    for (const row of rows) {
      const expired = !!row.closingDate && row.closingDate < now
      await tx.opportunity.update({ where: { id: row.id }, data: { status: expired ? 'EXPIRED' : 'ACTIVE', verificationStatus: expired ? 'EXPIRED' : 'PENDING' } })
      await audit(tx, admin.id, 'RESTORE', 'Opportunity', row.id, { bulk: true, result: expired ? 'EXPIRED' : 'ACTIVE' })
    }
  })
  return { restored: rows.length, skipped: ids.length - rows.length }
}

/** Features or unfeatures active listings without changing their verification state. */
export async function bulkSetFeatured(rawIds: unknown, featured: boolean) {
  const admin = await requireAdmin()
  const parsed = z.array(z.string().min(1).max(40)).min(1).max(50).safeParse(rawIds)
  if (!parsed.success) throw new AppError('VALIDATION', 'Select between 1 and 50 listings')
  const ids = [...new Set(parsed.data)]
  const rows = await prisma.opportunity.findMany({ where: { id: { in: ids }, status: 'ACTIVE' }, select: { id: true } })
  if (!rows.length) throw new AppError('NOT_FOUND', 'Only active listings can be featured')
  await prisma.$transaction(async (tx) => {
    await tx.opportunity.updateMany({ where: { id: { in: rows.map((row) => row.id) } }, data: { isFeatured: featured } })
    for (const row of rows) await audit(tx, admin.id, featured ? 'FEATURE' : 'UNFEATURE', 'Opportunity', row.id, { bulk: true })
  })
  return { changed: rows.length, skipped: ids.length - rows.length }
}

/** Restores an archived or expired listing for admin review. It is never auto-verified. */
export async function restoreOpportunity(id: string) {
  const admin = await requireAdmin()
  const o = await prisma.opportunity.findUnique({ where: { id }, select: { status: true, closingDate: true } })
  if (!o) throw new AppError('NOT_FOUND', 'Opportunity not found')
  if (o.status !== 'ARCHIVED' && o.status !== 'EXPIRED') throw new AppError('CONFLICT', 'Only archived or expired listings can be restored')
  const expired = o.closingDate && o.closingDate < new Date()
  await prisma.$transaction(async (tx) => {
    await tx.opportunity.update({ where: { id }, data: { status: expired ? 'EXPIRED' : 'ACTIVE', verificationStatus: expired ? 'EXPIRED' : 'PENDING' } })
    await audit(tx, admin.id, 'RESTORE', 'Opportunity', id, { result: expired ? 'EXPIRED' : 'ACTIVE' })
  })
}
