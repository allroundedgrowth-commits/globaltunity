// Opportunity data access layer

import type { Prisma } from '@prisma/client'
import prisma from './client'
import type { OpportunityWithCategory } from '@/types'

// Parse JSON list columns stored as strings in SQLite. Kept in lib/db only.
const list = (raw: string | null): string[] | null => {
  if (!raw) return null
  try {
    const v = JSON.parse(raw)
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : null
  } catch {
    return null
  }
}

type Row = Prisma.OpportunityGetPayload<{ include: { category: true } }>

export function parseOpportunity(opp: Row): OpportunityWithCategory {
  return {
    ...opp,
    fundingType: opp.fundingType as OpportunityWithCategory['fundingType'],
    minEducationLevel: opp.minEducationLevel as OpportunityWithCategory['minEducationLevel'],
    maxEducationLevel: opp.maxEducationLevel as OpportunityWithCategory['maxEducationLevel'],
    verificationStatus: opp.verificationStatus as OpportunityWithCategory['verificationStatus'],
    status: opp.status as OpportunityWithCategory['status'],
    applicationCycle: opp.applicationCycle as OpportunityWithCategory['applicationCycle'],
    countryMatch: opp.countryMatch as OpportunityWithCategory['countryMatch'],
    eligibleCountries: list(opp.eligibleCountries),
    eligibleCitizenship: list(opp.eligibleCitizenship),
    excludedCountries: list(opp.excludedCountries),
    excludedCitizenship: list(opp.excludedCitizenship),
    requiredFields: list(opp.requiredFields),
    requiredSkills: list(opp.requiredSkills),
  }
}

/** Active and not past its closing date. Applied in every public query so an
 * unrun expiry job can never surface expired records. */
export const visibleWhere = (now = new Date()): Prisma.OpportunityWhereInput => ({
  status: 'ACTIVE',
  OR: [{ closingDate: null }, { closingDate: { gte: now } }],
})

/** Candidate rows for search: SQL handles scalar filters, lib/services handles list filters. */
export async function findSearchCandidates(where: Prisma.OpportunityWhereInput, now = new Date()) {
  const rows = await prisma.opportunity.findMany({
    where: { AND: [visibleWhere(now), where] },
    include: { category: true },
  })
  return rows.map(parseOpportunity)
}

/** Sets EXPIRED on records whose closing date has passed. Returns the ids changed. */
export async function markExpired(now = new Date()) {
  const due = await prisma.opportunity.findMany({
    where: { status: 'ACTIVE', closingDate: { lt: now } },
    select: { id: true },
  })
  if (!due.length) return []
  const ids = due.map((d) => d.id)
  await prisma.$transaction([
    prisma.opportunity.updateMany({ where: { id: { in: ids } }, data: { status: 'EXPIRED', verificationStatus: 'EXPIRED' } }),
    prisma.auditLog.createMany({
      data: ids.map((entityId) => ({ action: 'EXPIRE', entity: 'Opportunity', entityId, diff: JSON.stringify({ at: now.toISOString() }) })),
    }),
  ])
  return ids
}

export async function getOpportunityBySlug(slug: string): Promise<OpportunityWithCategory | null> {
  const opp = await prisma.opportunity.findUnique({
    where: { slug },
    include: { category: true },
  })
  if (!opp) return null
  return parseOpportunity(opp)
}

export async function getOpportunityById(id: string): Promise<OpportunityWithCategory | null> {
  const opp = await prisma.opportunity.findUnique({ where: { id }, include: { category: true } })
  return opp ? parseOpportunity(opp) : null
}

export async function getFeaturedOpportunities(limit = 6): Promise<OpportunityWithCategory[]> {
  const opps = await prisma.opportunity.findMany({
    where: { AND: [visibleWhere(), { isFeatured: true }] },
    include: { category: true },
    orderBy: { createdAt: 'desc' },
    take: limit,
  })
  return opps.map(parseOpportunity)
}

export async function getCategories() {
  return prisma.opportunityCategory.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: 'asc' },
    include: {
      _count: { select: { opportunities: true } },
    },
  })
}

export async function getUserSavedOpportunityIds(userId: string): Promise<string[]> {
  const saved = await prisma.savedOpportunity.findMany({
    where: { userId },
    select: { opportunityId: true },
  })
  return saved.map((s: any) => s.opportunityId)
}

export async function toggleSaveOpportunity(userId: string, opportunityId: string) {
  const existing = await prisma.savedOpportunity.findUnique({
    where: { userId_opportunityId: { userId, opportunityId } },
  })

  if (existing) {
    await prisma.savedOpportunity.delete({
      where: { userId_opportunityId: { userId, opportunityId } },
    })
    return { saved: false }
  } else {
    await prisma.savedOpportunity.create({
      data: { userId, opportunityId },
    })
    return { saved: true }
  }
}

export async function getSavedOpportunities(userId: string): Promise<OpportunityWithCategory[]> {
  const saved = await prisma.savedOpportunity.findMany({
    where: { userId },
    include: {
      opportunity: {
        include: { category: true },
      },
    },
    orderBy: { savedAt: 'desc' },
  })
  return saved.map((s: any) => parseOpportunity(s.opportunity))
}

export async function recordView(userId: string, opportunityId: string) {
  await prisma.recentlyViewedOpportunity.upsert({
    where: { userId_opportunityId: { userId, opportunityId } },
    update: { viewedAt: new Date() },
    create: { userId, opportunityId },
  })
}
