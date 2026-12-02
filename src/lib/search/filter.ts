// Pure search logic: SQL-able conditions are built as plain data, list conditions
// are applied in memory. No Prisma import, so this is testable without a database.

import { evaluateCountry } from '@/lib/eligibility/country'
import { EDUCATION_LEVEL_ORDER, type EducationLevel, type OpportunityWithCategory } from '@/types'
import type { SearchParams } from './params'

const DAY = 24 * 60 * 60 * 1000
const SCALE: EducationLevel[] = ['SECONDARY', 'UNDERGRADUATE', 'POSTGRADUATE', 'PHD', 'POSTDOC']

/** Scalar conditions, shaped as a Prisma `where` but typed loosely so this file stays Prisma-free. */
export function scalarWhere(p: SearchParams, now: Date, opts: { insensitive?: boolean } = {}): Record<string, unknown> {
  const and: Record<string, unknown>[] = []
  if (p.q) {
    and.push({
      // SQLite LIKE is already case-insensitive for ASCII; PostgreSQL needs mode: 'insensitive'.
      OR: ['title', 'providerName', 'shortDescription', 'fullDescription'].map((f) => ({ [f]: { contains: p.q, ...(opts.insensitive ? { mode: 'insensitive' } : {}) } })),
    })
  }
  if (p.category) and.push({ category: { slug: p.category } })
  if (p.fundingType) and.push({ fundingType: p.fundingType })
  if (p.fullyFunded) and.push({ isFullyFunded: true })
  if (p.closesWithin) and.push({ closingDate: { gte: now, lte: new Date(now.getTime() + p.closesWithin * DAY) } })
  if (p.age !== undefined) {
    and.push({ OR: [{ minAge: null }, { minAge: { lte: p.age } }] }, { OR: [{ maxAge: null }, { maxAge: { gte: p.age } }] })
  }
  if (p.experience !== undefined) and.push({ OR: [{ minExperience: null }, { minExperience: { lte: p.experience } }] })
  if (p.format === 'remote') and.push({ isRemote: true })
  if (p.format === 'in-person') and.push({ isInPerson: true })
  if (p.verification) and.push({ verificationStatus: p.verification })
  if (p.openNow) and.push({ applicationCycle: { in: ['OPEN', 'ROLLING'] } })
  return and.length ? { AND: and } : {}
}

/** Education: the user's level must sit within the stated bounds. Off-scale levels only match unbounded records. */
export function educationMatches(o: Pick<OpportunityWithCategory, 'minEducationLevel' | 'maxEducationLevel'>, level: EducationLevel) {
  if (!o.minEducationLevel && !o.maxEducationLevel) return true
  const i = SCALE.indexOf(level)
  if (i < 0) return false // PROFESSIONAL / OTHER cannot be compared to a bound
  if (o.minEducationLevel && i < EDUCATION_LEVEL_ORDER.indexOf(o.minEducationLevel)) return false
  if (o.maxEducationLevel && i > EDUCATION_LEVEL_ORDER.indexOf(o.maxEducationLevel)) return false
  return true
}

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

/** Discipline: records with no stated field accept any field; otherwise whole-word match. */
export function fieldMatches(o: Pick<OpportunityWithCategory, 'requiredFields'>, field: string) {
  if (!o.requiredFields?.length) return true
  const want = ` ${norm(field)} `
  return o.requiredFields.some((f) => {
    const have = ` ${norm(f)} `
    return have.includes(want) || want.includes(have)
  })
}

export function listFilter(items: OpportunityWithCategory[], p: SearchParams) {
  return items.filter((o) => {
    if (p.country || p.citizenship) {
      const { verdict, code } = evaluateCountry(o, { residence: p.country, citizenship: p.citizenship })
      if (verdict === 'FAIL') return false
      // A search filter only answers the question asked. If the only open point is an
      // exclusion on the dimension the user did not filter by (e.g. Gates excludes UK
      // citizens, user filtered by residence only), keep the listing. The matching
      // engine stays strict and reports this as "needs confirmation".
      if (verdict === 'UNKNOWN' && code !== 'EXCLUSION_UNCHECKED' && !p.includeUnstated) return false
    }
    if (p.educationLevel && !educationMatches(o, p.educationLevel)) return false
    if (p.field && !fieldMatches(o, p.field)) return false
    return true
  })
}

const CYCLE_RANK = { OPEN: 0, ROLLING: 0, UNKNOWN: 1, CLOSED: 2 } as const
const VERIFY_RANK: Record<string, number> = { VERIFIED: 0, PENDING: 1, UNVERIFIED: 2 }
const time = (d: Date | null) => (d ? d.getTime() : Number.POSITIVE_INFINITY)

/**
 * relevance (until Phase 3 adds match scores): open rounds first, then better-checked
 * records, then soonest deadline, then newest. deadline: soonest first, no deadline last.
 */
export function sortItems(items: OpportunityWithCategory[], sort: SearchParams['sort'] = 'relevance') {
  const byDeadline = (a: OpportunityWithCategory, b: OpportunityWithCategory) => time(a.closingDate) - time(b.closingDate)
  const byNewest = (a: OpportunityWithCategory, b: OpportunityWithCategory) => b.createdAt.getTime() - a.createdAt.getTime()
  const tie = (a: OpportunityWithCategory, b: OpportunityWithCategory) => a.id.localeCompare(b.id)

  const cmp =
    sort === 'deadline'
      ? (a: OpportunityWithCategory, b: OpportunityWithCategory) => byDeadline(a, b) || byNewest(a, b) || tie(a, b)
      : sort === 'newest'
        ? (a: OpportunityWithCategory, b: OpportunityWithCategory) => byNewest(a, b) || tie(a, b)
        : (a: OpportunityWithCategory, b: OpportunityWithCategory) =>
            CYCLE_RANK[a.applicationCycle] - CYCLE_RANK[b.applicationCycle] ||
            (VERIFY_RANK[a.verificationStatus] ?? 3) - (VERIFY_RANK[b.verificationStatus] ?? 3) ||
            byDeadline(a, b) || byNewest(a, b) || tie(a, b)

  return [...items].sort(cmp)
}

export const PAGE_SIZE = 24

export function paginate<T>(items: T[], page = 1, size = PAGE_SIZE) {
  const totalPages = Math.max(1, Math.ceil(items.length / size))
  const current = Math.min(page, totalPages)
  return { items: items.slice((current - 1) * size, current * size), total: items.length, page: current, totalPages }
}
