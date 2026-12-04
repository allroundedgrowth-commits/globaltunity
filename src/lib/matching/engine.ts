/**
 * Matching engine (spec 07). Pure and deterministic: same inputs and `now`, same result.
 *
 * 1. Category comes from eligibility only:
 *    hard FAIL -> NOT_ELIGIBLE (score 0)
 *    hard UNKNOWN -> ELIGIBILITY_UNKNOWN (score capped at 59)
 *    a stated requirement FAILs -> POTENTIAL_MATCH
 *    otherwise score >= 70 with real preference evidence -> STRONG_MATCH, else ELIGIBLE
 * 2. Score = 40 + 60 x alignment, where alignment is the weighted mean of the
 *    criteria that can actually be evaluated. Missing data is left out of the
 *    denominator and listed under "needs confirmation" instead of guessed.
 */

import { availabilityOf, evaluateEligibility, type EligibilityOpportunity, type EligibilityProfile, type RequirementResult } from '@/lib/eligibility/evaluate'
import type { MatchCategory, MatchFactor, MatchResult, OpportunityWithCategory, UserProfileData } from '@/types'

export type MatchOpportunity = EligibilityOpportunity &
  Pick<OpportunityWithCategory, 'category' | 'isFullyFunded' | 'fundingType' | 'isRemote' | 'isInPerson'>
export type MatchProfile = EligibilityProfile &
  Pick<UserProfileData, 'preferredCategories' | 'wantFullyFunded' | 'wantPartialFunding' | 'wantRemote' | 'wantInPerson'>

export const WEIGHTS = { field: 25, skills: 20, experience: 15, gpa: 10, categories: 10, funding: 10, format: 10 } as const
export const UNKNOWN_CAP = 59
export const STRONG_THRESHOLD = 70
const BASE = 40

const LABELS: Record<string, string> = {
  availability: 'Applications', country: 'Country', education: 'Education', age: 'Age', gpa: 'Grade',
  experience: 'Experience', skills: 'Skills', field: 'Academic field', categories: 'Opportunity type',
  funding: 'Funding preference', format: 'Format preference',
}

interface Preference { id: keyof typeof WEIGHTS; value: number; message: string }

/** Preference criteria with a value in [0, 1], or nothing when they cannot be evaluated. */
function preferences(o: MatchOpportunity, p: MatchProfile, req: RequirementResult[]): Preference[] {
  const out: Preference[] = []
  const byId = (id: string) => req.find((x) => x.id === id)!

  // Stated requirements double as alignment signals when they can be judged.
  for (const id of ['field', 'experience', 'gpa'] as const) {
    const x = byId(id)
    if (x.verdict === 'PASS' || x.verdict === 'FAIL') out.push({ id, value: x.verdict === 'PASS' ? 1 : 0, message: x.message })
  }
  const sk = byId('skills')
  if (sk.verdict === 'PASS' || sk.verdict === 'FAIL') out.push({ id: 'skills', value: sk.ratio ?? 0, message: sk.message })

  if (p.preferredCategories.length) {
    const hit = p.preferredCategories.includes(o.category.slug)
    out.push({ id: 'categories', value: hit ? 1 : 0, message: hit ? `${o.category.name} is one of your preferred types` : `${o.category.name} is not one of your preferred types` })
  }

  if ((p.wantFullyFunded || p.wantPartialFunding) && o.fundingType !== 'UNKNOWN') {
    const partial = ['PARTIAL_FUNDING', 'STIPEND', 'GRANT', 'PRIZE'].includes(o.fundingType)
    const hit = o.isFullyFunded || (p.wantPartialFunding && partial)
    out.push({ id: 'funding', value: hit ? 1 : 0, message: hit ? (o.isFullyFunded ? 'Fully funded, as you prefer' : 'Offers funding, as you prefer') : 'Funding does not match your preference' })
  }

  if (p.wantRemote || p.wantInPerson) {
    const hit = (p.wantRemote && o.isRemote) || (p.wantInPerson && o.isInPerson)
    out.push({ id: 'format', value: hit ? 1 : 0, message: hit ? (o.isRemote && p.wantRemote ? 'Remote, as you prefer' : 'In person, as you prefer') : 'Format does not match your preference' })
  }
  return out
}

function categoryOf(req: RequirementResult[], score: number, neutral: boolean): MatchCategory {
  const hard = req.filter((x) => x.tier === 'HARD')
  if (hard.some((x) => x.verdict === 'FAIL')) return 'NOT_ELIGIBLE'
  if (hard.some((x) => x.verdict === 'UNKNOWN')) return 'ELIGIBILITY_UNKNOWN'
  if (req.some((x) => x.tier === 'STATED' && x.verdict === 'FAIL')) return 'POTENTIAL_MATCH'
  // A strong match needs evidence: the neutral midpoint (nothing to compare) never qualifies.
  return !neutral && score >= STRONG_THRESHOLD ? 'STRONG_MATCH' : 'ELIGIBLE'
}

export function calculateMatch(o: MatchOpportunity, p: MatchProfile, now: Date): MatchResult {
  const req = evaluateEligibility(o, p, now)
  const prefs = preferences(o, p, req)

  const total = prefs.reduce((s, x) => s + WEIGHTS[x.id], 0)
  const neutralAlignment = total === 0
  const alignment = neutralAlignment ? 0.5 : prefs.reduce((s, x) => s + WEIGHTS[x.id] * x.value, 0) / total
  const raw = Math.round(BASE + (100 - BASE) * alignment)

  const category = categoryOf(req, raw, neutralAlignment)
  const score = category === 'NOT_ELIGIBLE' ? 0 : category === 'ELIGIBILITY_UNKNOWN' ? Math.min(raw, UNKNOWN_CAP) : raw

  const whyMatch: string[] = []
  const needsConfirmation: string[] = []
  const whyNotQualify: string[] = []

  for (const x of req) {
    if (x.verdict === 'PASS') whyMatch.push(x.message)
    else if (x.verdict === 'UNKNOWN') needsConfirmation.push(x.message)
    else if (x.verdict === 'FAIL') whyNotQualify.push(x.message)
  }
  // Preference-only signals (requirement messages are already listed above).
  for (const x of prefs.filter((x) => x.id === 'categories' || x.id === 'funding' || x.id === 'format')) {
    if (x.value === 1) whyMatch.push(x.message)
  }

  const availability = availabilityOf(o, now)
  if (availability.state === 'CLOSED_ROUND' || availability.state === 'NOT_YET_OPEN') needsConfirmation.push(availability.message)
  if (neutralAlignment && category !== 'NOT_ELIGIBLE') {
    // Say which side is missing information, so we never ask for data the user already gave.
    const listingStates = !!(o.requiredFields?.length || o.requiredSkills?.length || o.minExperience != null || o.gpaRequirement != null)
    const profileHasPrefs = p.preferredCategories.length > 0 || p.wantFullyFunded || p.wantPartialFunding || p.wantRemote || p.wantInPerson
    needsConfirmation.push(
      listingStates
        ? 'Add your field, skills and experience so they can be compared with this listing'
        : profileHasPrefs
          ? 'This listing states no field, skills or experience to compare, so the score is a midpoint'
          : 'Add your preferences (types, funding, format) for a more precise score; this listing states no field or skills to compare',
    )
  }

  const factors: MatchFactor[] = [
    ...req.map((x) => ({ id: x.id, criterion: LABELS[x.id], tier: x.tier, verdict: x.verdict, message: x.message, ...(x.confirmationSource ? { confirmationSource: x.confirmationSource } : {}) })),
    ...prefs
      .filter((x) => x.id === 'categories' || x.id === 'funding' || x.id === 'format')
      .map((x) => ({ id: x.id, criterion: LABELS[x.id], tier: 'PREFERENCE' as const, verdict: x.value === 1 ? ('PASS' as const) : ('FAIL' as const), message: x.message })),
  ]

  return { score, category, availability, factors, whyMatch, needsConfirmation, whyNotQualify, neutralAlignment }
}

/** Whether a result may be shown as a recommendation (dashboard, Radar). */
export function recommendable(m: MatchResult, o: Pick<OpportunityWithCategory, 'status' | 'closingDate' | 'applicationCycle'>, now: Date) {
  if (m.category === 'NOT_ELIGIBLE') return false
  if (o.status !== 'ACTIVE') return false
  if (o.closingDate && o.closingDate < now) return false
  return o.applicationCycle !== 'CLOSED'
}

const CATEGORY_RANK: Record<MatchCategory, number> = {
  STRONG_MATCH: 0, ELIGIBLE: 1, POTENTIAL_MATCH: 2, ELIGIBILITY_UNKNOWN: 3, NOT_ELIGIBLE: 4,
}

/** Order for "relevance": category, then score, then soonest deadline, then id for stability. */
export function compareMatches(
  a: { match: MatchResult; closingDate: Date | null; id: string },
  b: { match: MatchResult; closingDate: Date | null; id: string },
) {
  const t = (d: Date | null) => (d ? d.getTime() : Number.POSITIVE_INFINITY)
  return (
    CATEGORY_RANK[a.match.category] - CATEGORY_RANK[b.match.category] ||
    b.match.score - a.match.score ||
    t(a.closingDate) - t(b.closingDate) ||
    a.id.localeCompare(b.id)
  )
}
