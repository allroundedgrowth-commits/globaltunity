// Opportunity data access layer

import prisma from './client'
import type { OpportunityFilters, OpportunityWithCategory } from '@/types'

// Parse JSON fields stored as strings in SQLite
function parseOpportunity(opp: any): OpportunityWithCategory {
  return {
    ...opp,
    eligibleCountries: opp.eligibleCountries ? JSON.parse(opp.eligibleCountries) : null,
    eligibleCitizenship: opp.eligibleCitizenship ? JSON.parse(opp.eligibleCitizenship) : null,
    excludedCountries: opp.excludedCountries ? JSON.parse(opp.excludedCountries) : null,
    requiredFields: opp.requiredFields ? JSON.parse(opp.requiredFields) : null,
    requiredSkills: opp.requiredSkills ? JSON.parse(opp.requiredSkills) : null,
  }
}

export async function getOpportunities(filters: OpportunityFilters = {}) {
  const {
    q,
    category,
    educationLevel,
    fundingType,
    isFullyFunded,
    isRemote,
    sort = 'newest',
    page = 1,
    limit = 20,
  } = filters

  const skip = (page - 1) * limit

  const where: any = {
    status: 'ACTIVE',
  }

  if (q) {
    where.OR = [
      { title: { contains: q } },
      { shortDescription: { contains: q } },
      { providerName: { contains: q } },
      { fullDescription: { contains: q } },
    ]
  }

  if (category) {
    where.category = { slug: category }
  }

  if (educationLevel) {
    where.minEducationLevel = educationLevel
  }

  if (fundingType) {
    where.fundingType = fundingType
  }

  if (isFullyFunded) {
    where.isFullyFunded = true
  }

  if (isRemote) {
    where.isRemote = true
  }

  const orderBy: any =
    sort === 'deadline'
      ? { closingDate: 'asc' }
      : sort === 'newest'
      ? { createdAt: 'desc' }
      : { viewCount: 'desc' }

  const [items, total] = await Promise.all([
    prisma.opportunity.findMany({
      where,
      include: {
        category: true,
      },
      orderBy,
      skip,
      take: limit,
    }),
    prisma.opportunity.count({ where }),
  ])

  return {
    items: items.map(parseOpportunity),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  }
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
  const opp = await prisma.opportunity.findUnique({
    where: { id },
    include: { category: true },
  })
  if (!opp) return null
  return parseOpportunity(opp)
}

export async function getFeaturedOpportunities(limit = 6): Promise<OpportunityWithCategory[]> {
  const opps = await prisma.opportunity.findMany({
    where: { status: 'ACTIVE', isFeatured: true },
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

export async function getOpportunitiesForUser(userId: string, limit = 10): Promise<OpportunityWithCategory[]> {
  // Get recently active opportunities not yet viewed
  const viewed = await prisma.recentlyViewedOpportunity.findMany({
    where: { userId },
    select: { opportunityId: true },
  })
  const viewedIds = viewed.map((v: any) => v.opportunityId)

  const opps = await prisma.opportunity.findMany({
    where: {
      status: 'ACTIVE',
      id: { notIn: viewedIds.length > 0 ? viewedIds : ['__none__'] },
    },
    include: { category: true },
    orderBy: { createdAt: 'desc' },
    take: limit,
  })
  return opps.map(parseOpportunity)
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
