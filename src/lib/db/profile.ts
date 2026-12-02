// Profile persistence. JSON list columns are parsed and serialised here and nowhere else.

import prisma from './client'
import type { UserProfileData, EducationLevel, EmploymentStatus } from '@/types'

const LIST_FIELDS = [
  'researchInterests', 'skills', 'careerInterests', 'projectInterests', 'preferredCategories', 'preferredCountries',
] as const

function parseList(raw: string | null | undefined): string[] {
  if (!raw) return []
  try {
    const v = JSON.parse(raw)
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function toProfileData(row: NonNullable<Awaited<ReturnType<typeof prisma.userProfile.findUnique>>>): UserProfileData {
  return {
    ...row,
    educationLevel: row.educationLevel as EducationLevel | null,
    employmentStatus: row.employmentStatus as EmploymentStatus | null,
    researchInterests: parseList(row.researchInterests),
    skills: parseList(row.skills),
    careerInterests: parseList(row.careerInterests),
    projectInterests: parseList(row.projectInterests),
    preferredCategories: parseList(row.preferredCategories),
    preferredCountries: parseList(row.preferredCountries),
  }
}

export async function getProfile(userId: string): Promise<UserProfileData | null> {
  const row = await prisma.userProfile.findUnique({ where: { userId } })
  return row ? toProfileData(row) : null
}

export async function updateProfile(userId: string, data: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  const stored: Record<string, unknown> = { ...data, ...extra }
  for (const f of LIST_FIELDS) {
    if (Array.isArray(stored[f])) stored[f] = JSON.stringify(stored[f])
  }
  const row = await prisma.userProfile.upsert({
    where: { userId },
    update: stored,
    create: { userId, ...stored },
  })
  return toProfileData(row)
}

const VISIT_GAP_MS = 30 * 60 * 1000

/**
 * Starts a new visit when the last one began more than 30 minutes ago. The start of
 * the previous visit becomes the "new since your last visit" reference point, so
 * reloading the dashboard does not reset what counts as new.
 */
export async function touchVisit(userId: string, now = new Date()) {
  const p = await prisma.userProfile.findUnique({ where: { userId }, select: { lastSeenAt: true } })
  if (!p) return
  if (p.lastSeenAt && now.getTime() - p.lastSeenAt.getTime() < VISIT_GAP_MS) return
  await prisma.userProfile.updateMany({ where: { userId }, data: { previousSeenAt: p.lastSeenAt, lastSeenAt: now } })
}
