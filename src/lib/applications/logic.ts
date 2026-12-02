// Pure application-tracker rules. No I/O, so they are unit tested directly.

import { z } from 'zod'
import type { ApplicationStatus, ApplicationWithOpportunity, ChecklistItem } from '@/types'

export const STATUSES = [
  'SAVED', 'PREPARING', 'READY_TO_APPLY', 'APPLIED', 'INTERVIEW', 'SHORTLISTED', 'ACCEPTED', 'REJECTED', 'WITHDRAWN',
] as const satisfies readonly ApplicationStatus[]

/** Still in progress before submission. */
export const PRE_SUBMIT: readonly ApplicationStatus[] = ['SAVED', 'PREPARING', 'READY_TO_APPLY']
/** Submitted and waiting on the provider. */
export const IN_REVIEW: readonly ApplicationStatus[] = ['APPLIED', 'INTERVIEW', 'SHORTLISTED']
export const FINISHED: readonly ApplicationStatus[] = ['ACCEPTED', 'REJECTED', 'WITHDRAWN']

export const checklistItemSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().trim().min(1).max(200),
  done: z.boolean(),
  source: z.enum(['listing', 'user', 'step']),
})
export const checklistSchema = z.array(checklistItemSchema).max(50)

let counter = 0
export const newItemId = () => `i${Date.now().toString(36)}${(counter++).toString(36)}`

/**
 * Checklist from the listing's stated requirements. Items are split only on clear
 * separators so wording stays the provider's. If nothing is stated, the user gets a
 * single step to read the official requirements rather than invented ones.
 */
export function seedChecklist(requirements: string | null): ChecklistItem[] {
  const parts = (requirements ?? '')
    .split(/[;\n]|,(?![^()]*\))/)
    .map((s) => s.replace(/^\s*(and|plus)\s+/i, '').replace(/\.$/, '').trim())
    .filter((s) => s.length >= 2) // keep short items such as "CV"
    .slice(0, 20)
  const fromListing = parts.map((label) => ({ id: newItemId(), label: label[0].toUpperCase() + label.slice(1), done: false, source: 'listing' as const }))
  const steps: ChecklistItem[] = [
    ...(fromListing.length ? [] : [{ id: newItemId(), label: 'Read the requirements on the official site', done: false, source: 'step' as const }]),
    { id: newItemId(), label: 'Submit on the official site', done: false, source: 'step' as const },
  ]
  return [...fromListing, ...steps]
}

export const progress = (items: ChecklistItem[]) => (items.length ? Math.round((items.filter((i) => i.done).length / items.length) * 100) : 0)

/** The deadline that applies: the user's own if set, otherwise the listing's. */
export const effectiveDeadline = (a: Pick<ApplicationWithOpportunity, 'deadline' | 'opportunity'>) => a.deadline ?? a.opportunity.closingDate

const DAY = 86_400_000
export const SOON_DAYS = 14

/** Applications the user should act on now (Radar "needs attention"). */
export function needsAttention(a: ApplicationWithOpportunity, now: Date): string | null {
  if (!PRE_SUBMIT.includes(a.status)) return null
  const d = effectiveDeadline(a)
  if (!d) return null
  if (d < now) return 'Deadline passed before you recorded a submission'
  if (d.getTime() - now.getTime() <= SOON_DAYS * DAY) {
    const days = Math.max(0, Math.ceil((d.getTime() - now.getTime()) / DAY))
    return `${days === 0 ? 'Due today' : `Due in ${days} day${days === 1 ? '' : 's'}`}, ${progress(a.checklist)}% of checklist done`
  }
  return null
}

/** Dates that change with status, so the record stays consistent. */
export function statusSideEffects(prev: { status: ApplicationStatus; submittedAt: Date | null; decisionAt: Date | null }, next: ApplicationStatus, now: Date) {
  const out: { submittedAt?: Date | null; decisionAt?: Date | null } = {}
  if (!PRE_SUBMIT.includes(next) && !prev.submittedAt && next !== 'WITHDRAWN') out.submittedAt = now
  if (PRE_SUBMIT.includes(next) && prev.submittedAt) out.submittedAt = null
  if ((next === 'ACCEPTED' || next === 'REJECTED') && !prev.decisionAt) out.decisionAt = now
  if (!FINISHED.includes(next) && prev.decisionAt) out.decisionAt = null
  return out
}
