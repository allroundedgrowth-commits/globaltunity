// Curation desk (spec 14): what the team should check next, and quick tools to do it.

import { z } from 'zod'
import type { Prisma } from '@prisma/client'
import prisma from '@/lib/db/client'
import { requireAdmin } from '@/lib/auth/guards'
import { AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { safeFetch } from '@/lib/ingest/safe-fetch'
import { classifyLink, combine } from '@/lib/ingest/links'

const DAY = 86_400_000
export const RECHECK_DAYS = 30
const SOON_DAYS = 14
const QUEUE_SIZE = 8

const daysAgo = (d: Date, now: Date) => Math.floor((now.getTime() - d.getTime()) / DAY)
const daysUntil = (d: Date, now: Date) => Math.ceil((d.getTime() - now.getTime()) / DAY)

const queueSelect = {
  id: true, slug: true, title: true, providerName: true, verificationStatus: true, closingDate: true, openingDate: true,
  sourceCheckedAt: true, linkStatus: true, linkNote: true, linkCheckedAt: true, sourceUrl: true, officialUrl: true, applicationUrl: true,
  _count: { select: { savedBy: true, applications: true, recentlyViewed: true } },
} satisfies Prisma.OpportunitySelect
type Row = Prisma.OpportunityGetPayload<{ select: typeof queueSelect }>

export interface QueueItem {
  id: string
  slug: string
  title: string
  providerName: string
  verificationStatus: string
  reason: string
  demand: number
  /** Where to read the facts: the recorded source, else the official page, else the application link. */
  checkUrl: string
}
export interface Queue {
  count: number
  items: QueueItem[]
}

const demandOf = (r: Row) => r._count.savedBy + r._count.applications + r._count.recentlyViewed
const item = (r: Row, reason: string): QueueItem => ({ id: r.id, slug: r.slug, title: r.title, providerName: r.providerName, verificationStatus: r.verificationStatus, reason, demand: demandOf(r), checkUrl: r.sourceUrl ?? r.officialUrl ?? r.applicationUrl })
const usersLine = (r: Row) => {
  const parts = [r._count.savedBy && `${r._count.savedBy} saved`, r._count.applications && `${r._count.applications} tracking`, r._count.recentlyViewed && `${r._count.recentlyViewed} viewed`].filter(Boolean)
  return parts.length ? parts.join(', ') : 'no user activity yet'
}
const time = (d: Date | null) => d?.getTime() ?? Number.POSITIVE_INFINITY

export async function curationQueues(now = new Date()) {
  await requireAdmin()
  const active = { status: 'ACTIVE' }
  const recheckBefore = new Date(now.getTime() - RECHECK_DAYS * DAY)
  const soon = new Date(now.getTime() + SOON_DAYS * DAY)
  const [unchecked, stale, opening, closing, broken] = await Promise.all([
    prisma.opportunity.findMany({ where: { ...active, verificationStatus: { in: ['PENDING', 'UNVERIFIED'] } }, select: queueSelect }),
    prisma.opportunity.findMany({ where: { ...active, OR: [{ sourceCheckedAt: null }, { sourceCheckedAt: { lt: recheckBefore } }] }, select: queueSelect }),
    prisma.opportunity.findMany({ where: { ...active, applicationCycle: 'CLOSED', openingDate: { lte: soon } }, select: queueSelect }),
    prisma.opportunity.findMany({ where: { ...active, closingDate: { gt: now, lte: soon } }, select: queueSelect }),
    prisma.opportunity.findMany({ where: { ...active, linkStatus: 'BROKEN' }, select: queueSelect }),
  ])

  const firstCheck = unchecked
    .sort((a, b) => demandOf(b) - demandOf(a) || time(a.closingDate) - time(b.closingDate))
    .map((r) => item(r, `${r.verificationStatus === 'UNVERIFIED' ? 'Not checked against a source' : 'Awaiting review'} · ${usersLine(r)}${r.closingDate && r.closingDate > now ? ` · closes in ${daysUntil(r.closingDate, now)} days` : ''}`))
  const recheck = stale
    .sort((a, b) => (a.sourceCheckedAt?.getTime() ?? 0) - (b.sourceCheckedAt?.getTime() ?? 0))
    .map((r) => item(r, r.sourceCheckedAt ? `Official page last read ${daysAgo(r.sourceCheckedAt, now)} days ago` : 'Official page never read'))
  const opened = opening
    .sort((a, b) => time(a.openingDate) - time(b.openingDate))
    .map((r) => item(r, r.openingDate! <= now ? `Marked closed, but its opening date (${r.openingDate!.toISOString().slice(0, 10)}) has passed` : `Opens in ${daysUntil(r.openingDate!, now)} days (${r.openingDate!.toISOString().slice(0, 10)})`))
  const closingSoon = closing
    .sort((a, b) => time(a.closingDate) - time(b.closingDate))
    .map((r) => item(r, `Closes in ${daysUntil(r.closingDate!, now)} days${r.verificationStatus === 'VERIFIED' ? '' : ' · not verified yet'} · ${usersLine(r)}`))
  const brokenLinks = broken
    .sort((a, b) => demandOf(b) - demandOf(a))
    .map((r) => item(r, `${r.linkNote ?? 'Link broken'}${r.linkCheckedAt ? ` (checked ${r.linkCheckedAt.toISOString().slice(0, 10)})` : ''}`))

  const q = (list: QueueItem[]): Queue => ({ count: list.length, items: list.slice(0, QUEUE_SIZE) })
  const [openReports, openSubmissions, newFeedItems, notLinkChecked] = await Promise.all([
    prisma.opportunityReport.count({ where: { status: 'OPEN' } }),
    prisma.opportunitySubmission.count({ where: { status: 'OPEN' } }),
    prisma.feedItem.count({ where: { status: 'NEW', source: { enabled: true } } }),
    prisma.opportunity.count({ where: { ...active, linkCheckedAt: null } }),
  ])
  return {
    firstCheck: q(firstCheck), recheck: q(recheck), opened: q(opened), closingSoon: q(closingSoon), brokenLinks: q(brokenLinks),
    inbox: { openReports, openSubmissions, newFeedItems }, notLinkChecked,
  }
}

const recheckInput = z.object({ confirm: z.literal(true, { error: 'Tick the box to confirm you read the official page today' }) })

/** "Checked the official page today; nothing changed." Changes only the check dates (spec 14 R2). */
export async function markStillCorrect(id: unknown, raw: unknown, now = new Date()) {
  const admin = await requireAdmin()
  const idp = z.string().min(1).max(40).safeParse(id)
  if (!idp.success) throw new AppError('NOT_FOUND', 'Opportunity not found')
  const p = recheckInput.safeParse(raw)
  if (!p.success) throw new AppError('VALIDATION', p.error.issues[0].message)
  const o = await prisma.opportunity.findUnique({ where: { id: idp.data }, select: { status: true, verificationStatus: true, sourceUrl: true, officialUrl: true } })
  if (!o) throw new AppError('NOT_FOUND', 'Opportunity not found')
  if (o.status !== 'ACTIVE') throw new AppError('VALIDATION', 'Only active listings can be re-checked')
  if (!o.sourceUrl && !o.officialUrl) throw new AppError('VALIDATION', 'This listing has no source page. Add one in the editor first.')
  const verified = o.verificationStatus === 'VERIFIED'
  // verifiedBy keeps the original verifier; the audit entry records who re-checked and which page.
  await prisma.$transaction([
    prisma.opportunity.update({ where: { id: idp.data }, data: { sourceCheckedAt: now, ...(verified ? { lastVerifiedAt: now } : {}) } }),
    prisma.auditLog.create({ data: { actorId: admin.id, action: 'RECHECK', entity: 'Opportunity', entityId: idp.data, diff: JSON.stringify({ unchanged: true, renewedVerification: verified, sourceUrl: o.sourceUrl ?? o.officialUrl }) } }),
  ])
  return { renewedVerification: verified }
}

/**
 * Checks application and official URLs of the listings checked longest ago.
 * Stops starting new checks after `budgetMs` so the request stays within its time limit.
 */
export async function checkLinks(opts: { limit?: number; http?: typeof fetch; now?: Date; budgetMs?: number; concurrency?: number } = {}) {
  const { limit = 60, http = safeFetch, now = new Date(), budgetMs = 90_000, concurrency = 5 } = opts
  const started = Date.now()
  const rows = await prisma.opportunity.findMany({
    where: { status: 'ACTIVE' },
    orderBy: { linkCheckedAt: { sort: 'asc', nulls: 'first' } },
    take: limit,
    select: { id: true, applicationUrl: true, officialUrl: true },
  })
  const tally = { checked: 0, ok: 0, broken: 0, unsure: 0 }
  let next = 0
  async function worker() {
    while (next < rows.length && Date.now() - started < budgetMs) {
      const r = rows[next++]
      const checks = [{ label: 'Application link', url: r.applicationUrl }, ...(r.officialUrl && r.officialUrl !== r.applicationUrl ? [{ label: 'Official page', url: r.officialUrl }] : [])]
      const results = await Promise.all(checks.map(async (c) => ({ label: c.label, r: await classifyLink(c.url, http) })))
      const res = combine(results)
      await prisma.opportunity.update({ where: { id: r.id }, data: { linkStatus: res.status, linkNote: res.note, linkCheckedAt: now } })
      tally.checked++
      tally[res.status === 'OK' ? 'ok' : res.status === 'BROKEN' ? 'broken' : 'unsure']++
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, rows.length) }, worker))
  return tally
}

export async function checkLinksAsAdmin() {
  await requireAdmin()
  return checkLinks({ limit: 20, budgetMs: 40_000 })
}

/** Normalised keywords, or null when they should not be stored (too short, or look like personal data). */
export function normaliseMiss(q: string): string | null {
  const s = q.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 100)
  if (s.length < 2) return null
  if (/\S+@\S+\.\S+/.test(s)) return null
  if ((s.match(/\d/g) ?? []).length >= 6) return null
  return s
}

/** Counts a keyword search that returned nothing. Never throws: search must not break because of it. */
export async function recordSearchMiss(q: string, now = new Date()) {
  const query = normaliseMiss(q)
  if (!query) return
  try {
    await prisma.searchMiss.upsert({ where: { query }, update: { count: { increment: 1 }, lastSeenAt: now }, create: { query, firstSeenAt: now, lastSeenAt: now } })
  } catch (err) {
    logger.warn('could not record search miss', { err: String(err) })
  }
}

export async function pruneSearchMisses(now = new Date()) {
  return (await prisma.searchMiss.deleteMany({ where: { lastSeenAt: { lt: new Date(now.getTime() - 90 * DAY) } } })).count
}

export async function demandAndCoverage(now = new Date()) {
  await requireAdmin()
  const [misses, active, categories, byCat] = await Promise.all([
    prisma.searchMiss.findMany({ where: { lastSeenAt: { gte: new Date(now.getTime() - 30 * DAY) } }, orderBy: [{ count: 'desc' }, { lastSeenAt: 'desc' }], take: 10 }),
    prisma.opportunity.findMany({ where: { status: 'ACTIVE' }, select: queueSelect }),
    prisma.opportunityCategory.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' }, select: { id: true, name: true, slug: true } }),
    prisma.opportunity.groupBy({ by: ['categoryId', 'verificationStatus'], where: { status: 'ACTIVE' }, _count: true }),
  ])
  const topDemand = active
    .map((r) => ({ id: r.id, slug: r.slug, title: r.title, verificationStatus: r.verificationStatus, saved: r._count.savedBy, tracking: r._count.applications, viewed: r._count.recentlyViewed }))
    .filter((r) => r.saved + r.tracking + r.viewed > 0)
    .sort((a, b) => b.tracking - a.tracking || b.saved - a.saved || b.viewed - a.viewed)
    .slice(0, 8)
  const coverage = categories.map((c) => {
    const rows = byCat.filter((g) => g.categoryId === c.id)
    return { name: c.name, slug: c.slug, active: rows.reduce((n, g) => n + g._count, 0), verified: rows.filter((g) => g.verificationStatus === 'VERIFIED').reduce((n, g) => n + g._count, 0) }
  })
  return { misses: misses.map((m) => ({ query: m.query, count: m.count, lastSeenAt: m.lastSeenAt })), topDemand, coverage }
}

// Listing actions only. Approved submissions are counted through the IMPORT_CREATE they produce.
const WORK_ACTIONS = ['VERIFY', 'RECHECK', 'CREATE', 'UPDATE', 'IMPORT_CREATE', 'IMPORT_UPDATE']

export async function recentWork(now = new Date()) {
  await requireAdmin()
  const since = new Date(now.getTime() - 7 * DAY)
  const [grouped, latest] = await Promise.all([
    prisma.auditLog.groupBy({ by: ['action'], where: { createdAt: { gte: since }, entity: 'Opportunity', action: { in: WORK_ACTIONS } }, _count: true }),
    prisma.auditLog.findMany({ where: { entity: 'Opportunity' }, orderBy: { createdAt: 'desc' }, take: 10 }),
  ])
  const actors = await prisma.user.findMany({ where: { id: { in: latest.map((l) => l.actorId).filter((x): x is string => !!x) } }, select: { id: true, email: true } })
  const titles = await prisma.opportunity.findMany({ where: { id: { in: latest.map((l) => l.entityId) } }, select: { id: true, title: true } })
  const count = (a: string) => grouped.find((g) => g.action === a)?._count ?? 0
  return {
    week: { verified: count('VERIFY'), rechecked: count('RECHECK'), added: count('CREATE') + count('IMPORT_CREATE'), edited: count('UPDATE') + count('IMPORT_UPDATE') },
    latest: latest.map((l) => ({
      id: l.id, action: l.action, at: l.createdAt, entityId: l.entityId,
      title: titles.find((t) => t.id === l.entityId)?.title ?? 'Deleted listing',
      by: l.actorId ? actors.find((a) => a.id === l.actorId)?.email ?? 'deleted user' : 'system',
    })),
  }
}
