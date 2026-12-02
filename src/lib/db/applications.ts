// Application persistence. Every query is scoped by userId: a user can only ever
// read or change their own rows (spec 09 R2.4).

import type { Prisma } from '@prisma/client'
import prisma from './client'
import { parseOpportunity } from './opportunities'
import { checklistSchema } from '@/lib/applications/logic'
import type { ApplicationStatus, ApplicationWithOpportunity, ChecklistItem } from '@/types'

type Row = Prisma.ApplicationGetPayload<{ include: { opportunity: { include: { category: true } } } }>

function parse(row: Row): ApplicationWithOpportunity {
  let checklist: ChecklistItem[] = []
  try {
    const r = checklistSchema.safeParse(JSON.parse(row.checklistJson ?? '[]'))
    checklist = r.success ? r.data : []
  } catch { /* corrupt JSON: treat as empty */ }
  return { ...row, status: row.status as ApplicationStatus, checklist, opportunity: parseOpportunity(row.opportunity) }
}

const include = { opportunity: { include: { category: true } } } as const

export async function listApplications(userId: string) {
  const rows = await prisma.application.findMany({ where: { userId }, include, orderBy: { updatedAt: 'desc' } })
  return rows.map(parse)
}

export async function getApplication(userId: string, id: string) {
  const row = await prisma.application.findFirst({ where: { id, userId }, include })
  return row ? parse(row) : null
}

export async function findApplicationFor(userId: string, opportunityId: string) {
  return prisma.application.findUnique({ where: { userId_opportunityId: { userId, opportunityId } }, select: { id: true, status: true } })
}

export const countApplications = (userId: string) => prisma.application.count({ where: { userId } })

export async function createApplication(userId: string, opportunityId: string, checklist: ChecklistItem[]) {
  return prisma.application.create({
    data: { userId, opportunityId, status: 'PREPARING', checklistJson: JSON.stringify(checklist) },
    select: { id: true },
  })
}

/** Updates only if the row belongs to the user. Returns false when it does not. */
export async function updateApplication(
  userId: string,
  id: string,
  data: { status?: string; notes?: string | null; checklist?: ChecklistItem[]; submittedAt?: Date | null; decisionAt?: Date | null; deadline?: Date | null },
) {
  const { checklist, ...rest } = data
  const r = await prisma.application.updateMany({
    where: { id, userId },
    data: { ...rest, ...(checklist ? { checklistJson: JSON.stringify(checklist) } : {}) },
  })
  return r.count === 1
}

export async function deleteApplication(userId: string, id: string) {
  return (await prisma.application.deleteMany({ where: { id, userId } })).count === 1
}
