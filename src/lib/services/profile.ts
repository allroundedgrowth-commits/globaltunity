import { AppError } from '@/lib/errors'
import { getProfile, updateProfile } from '@/lib/db/profile'
import { STEPS, TOTAL_STEPS } from '@/lib/profile/schema'
import type { UserProfileData } from '@/types'

export function stepByNumber(n: number) {
  return STEPS.find((s) => s.n === n)
}

/** Validates one section, saves it, and advances onboarding. */
export async function saveStep(userId: string, step: number, raw: unknown) {
  const def = stepByNumber(step)
  if (!def) throw new AppError('NOT_FOUND', 'Unknown step')

  const parsed = def.schema.safeParse(raw)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    return { ok: false as const, error: issue.message, field: String(issue.path[0] ?? '') }
  }

  const current = await getProfile(userId)
  const nextStep = Math.max(current?.onboardingStep ?? 0, step)
  await updateProfile(userId, parsed.data as Record<string, unknown>, {
    onboardingStep: nextStep,
    onboardingComplete: nextStep >= TOTAL_STEPS,
  })
  return { ok: true as const, next: step + 1 }
}

/** Skipping stores nothing but moves on. The first step cannot be skipped. */
export async function skipStep(userId: string, step: number) {
  const def = stepByNumber(step)
  if (!def) throw new AppError('NOT_FOUND', 'Unknown step')
  if (def.required) throw new AppError('VALIDATION', 'This step is required')

  const current = await getProfile(userId)
  const nextStep = Math.max(current?.onboardingStep ?? 0, step)
  await updateProfile(userId, {}, { onboardingStep: nextStep, onboardingComplete: nextStep >= TOTAL_STEPS })
  return { next: step + 1 }
}

/** Fraction of profile fields the matching engine can use that are filled. Display only. */
export function completeness(p: UserProfileData | null): number {
  if (!p) return 0
  const checks = [
    !!p.countryOfResidence, !!p.countryOfCitizenship, !!p.dateOfBirth, !!p.educationLevel, !!p.fieldOfStudy,
    p.gpa != null, p.yearsOfExperience != null, p.skills.length > 0, p.preferredCategories.length > 0,
  ]
  return Math.round((checks.filter(Boolean).length / checks.length) * 100)
}
