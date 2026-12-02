// Application data access layer

import prisma from './client'
import type { ApplicationWithOpportunity, ApplicationStatus, ChecklistItem } from '@/types'

function parseApplication(app: any): ApplicationWithOpportunity {
  return {
    ...app,
    checklist: app.checklistJson ? JSON.parse(app.checklistJson) : [],
    opportunity: {
      ...app.opportunity,
      eligibleCountries: app.opportunity.eligibleCountries ? JSON.parse(app.opportunity.eligibleCountries) : null,
      eligibleCitizenship: app.opportunity.eligibleCitizenship ? JSON.parse(app.opportunity.eligibleCitizenship) : null,
      excludedCountries: app.opportunity.excludedCountries ? JSON.parse(app.opportunity.excludedCountries) : null,
      requiredFields: app.opportunity.requiredFields ? JSON.parse(app.opportunity.requiredFields) : null,
      requiredSkills: app.opportunity.requiredSkills ? JSON.parse(app.opportunity.requiredSkills) : null,
    },
  }
}

export async function getUserApplications(userId: string): Promise<ApplicationWithOpportunity[]> {
  const apps = await prisma.application.findMany({
    where: { userId },
    include: {
      opportunity: { include: { category: true } },
    },
    orderBy: { updatedAt: 'desc' },
  })
  return apps.map(parseApplication)
}

export async function getApplication(userId: string, opportunityId: string): Promise<ApplicationWithOpportunity | null> {
  const app = await prisma.application.findUnique({
    where: { userId_opportunityId: { userId, opportunityId } },
    include: {
      opportunity: { include: { category: true } },
    },
  })
  if (!app) return null
  return parseApplication(app)
}

export async function upsertApplication(
  userId: string,
  opportunityId: string,
  data: {
    status?: ApplicationStatus
    notes?: string
    checklist?: ChecklistItem[]
    submittedAt?: Date | null
    decisionAt?: Date | null
    deadline?: Date | null
  }
) {
  const updateData: any = {
    updatedAt: new Date(),
  }

  if (data.status !== undefined) updateData.status = data.status
  if (data.notes !== undefined) updateData.notes = data.notes
  if (data.checklist !== undefined) updateData.checklistJson = JSON.stringify(data.checklist)
  if (data.submittedAt !== undefined) updateData.submittedAt = data.submittedAt
  if (data.decisionAt !== undefined) updateData.decisionAt = data.decisionAt
  if (data.deadline !== undefined) updateData.deadline = data.deadline

  return prisma.application.upsert({
    where: { userId_opportunityId: { userId, opportunityId } },
    update: updateData,
    create: {
      userId,
      opportunityId,
      status: data.status || 'SAVED',
      notes: data.notes,
      checklistJson: data.checklist ? JSON.stringify(data.checklist) : null,
      deadline: data.deadline,
    },
  })
}

export async function getApplicationStats(userId: string) {
  const apps = await prisma.application.findMany({
    where: { userId },
    select: { status: true, deadline: true },
  })

  const now = new Date()
  const sevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)

  const stats = {
    total: apps.length,
    active: apps.filter((a: any) => !['ACCEPTED', 'REJECTED', 'WITHDRAWN'].includes(a.status)).length,
    upcomingDeadlines: apps.filter((a: any) => {
      if (!a.deadline) return false
      return a.deadline > now && a.deadline <= sevenDays
    }).length,
    byStatus: {} as Record<string, number>,
  }

  for (const app of apps) {
    stats.byStatus[app.status] = (stats.byStatus[app.status] || 0) + 1
  }

  return stats
}
