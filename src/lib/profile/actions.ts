'use server'

import { requireUser } from '@/lib/auth/guards'
import { saveStep, skipStep } from '@/lib/services/profile'
import { AppError } from '@/lib/errors'

export type StepResult = { ok: true; next: number } | { ok: false; error: string; field?: string }

const LIST_FIELDS = new Set([
  'researchInterests', 'skills', 'careerInterests', 'projectInterests', 'preferredCategories',
])

/** Form text lists arrive comma-separated; turn them into arrays before validation. */
function normalise(values: Record<string, unknown>) {
  const out: Record<string, unknown> = { ...values }
  for (const [k, v] of Object.entries(out)) {
    if (LIST_FIELDS.has(k) && typeof v === 'string') {
      out[k] = v.split(',').map((s) => s.trim()).filter(Boolean)
    }
  }
  return out
}

export async function saveStepAction(step: number, values: Record<string, unknown>): Promise<StepResult> {
  const user = await requireUser()
  return saveStep(user.id, step, normalise(values))
}

export async function skipStepAction(step: number): Promise<StepResult> {
  const user = await requireUser()
  try {
    return { ok: true, ...(await skipStep(user.id, step)) }
  } catch (e) {
    if (e instanceof AppError) return { ok: false, error: e.message }
    throw e
  }
}
