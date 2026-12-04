// Eligibility engine (spec 06). Pure: takes `now`, does no I/O, imports no framework.
// Each requirement is judged on its own; missing profile data is UNKNOWN, never PASS.

import { evaluateCountry } from './country'
import { EDUCATION_LEVEL_LABELS, type EducationLevel, type OpportunityWithCategory, type UserProfileData } from '@/types'
import { getCountryName } from '@/lib/utils/countries'

export type Verdict = 'PASS' | 'FAIL' | 'UNKNOWN' | 'NOT_STATED'
export type Tier = 'HARD' | 'STATED'
export type RequirementId = 'availability' | 'country' | 'education' | 'age' | 'gpa' | 'experience' | 'skills' | 'field'

export interface RequirementResult {
  id: RequirementId
  tier: Tier
  verdict: Verdict
  code: string
  message: string
  /** Which side needs information when verdict is UNKNOWN. */
  confirmationSource?: 'PROFILE' | 'LISTING' | 'MANUAL'
  /** Share of required items matched, for skills (0..1). */
  ratio?: number
}

export type AvailabilityState = 'OPEN' | 'ROLLING' | 'CLOSED_ROUND' | 'NOT_YET_OPEN' | 'DEADLINE_PASSED' | 'WITHDRAWN' | 'UNKNOWN'
export interface Availability { state: AvailabilityState; message: string }

export type EligibilityOpportunity = Pick<OpportunityWithCategory,
  | 'status' | 'closingDate' | 'openingDate' | 'applicationCycle'
  | 'eligibleCountries' | 'eligibleCitizenship' | 'excludedCountries' | 'excludedCitizenship' | 'countryMatch'
  | 'minEducationLevel' | 'maxEducationLevel' | 'minAge' | 'maxAge' | 'gpaRequirement' | 'gpaScale'
  | 'minExperience' | 'requiredSkills' | 'requiredFields'>

export type EligibilityProfile = Pick<UserProfileData,
  | 'countryOfResidence' | 'countryOfCitizenship' | 'dateOfBirth' | 'educationLevel' | 'gpa' | 'gpaScale'
  | 'yearsOfExperience' | 'skills' | 'fieldOfStudy' | 'researchInterests'>

export const HARD_IDS: readonly RequirementId[] = ['availability', 'country', 'education', 'age']

/** Ordered scale. PROFESSIONAL and OTHER are deliberately off the scale. */
export const EDUCATION_SCALE: readonly EducationLevel[] = ['SECONDARY', 'UNDERGRADUATE', 'POSTGRADUATE', 'PHD', 'POSTDOC']

const label = (l: EducationLevel) => EDUCATION_LEVEL_LABELS[l]
const confirmationSource = (verdict: Verdict, code: string): RequirementResult['confirmationSource'] => {
  if (verdict !== 'UNKNOWN') return undefined
  if (code === 'COUNTRIES_NOT_STATED') return 'LISTING'
  if (code === 'OFF_SCALE' || code === 'SCALE_MISMATCH') return 'MANUAL'
  return 'PROFILE'
}
const r = (id: RequirementId, tier: Tier, verdict: Verdict, code: string, message: string, ratio?: number): RequirementResult =>
  ({ id, tier, verdict, code, message, ...(confirmationSource(verdict, code) ? { confirmationSource: confirmationSource(verdict, code) } : {}), ...(ratio !== undefined ? { ratio } : {}) })

/** Whole years between two dates, computed on UTC calendar dates. */
export function ageAt(dob: Date, at: Date): number {
  let age = at.getUTCFullYear() - dob.getUTCFullYear()
  const before = at.getUTCMonth() < dob.getUTCMonth() || (at.getUTCMonth() === dob.getUTCMonth() && at.getUTCDate() < dob.getUTCDate())
  return before ? age - 1 : age
}

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9+#]+/g, ' ').trim()
/** Whole-word match in either direction: "data analysis" matches "analysis", "art" does not match "smart". */
export function termsMatch(a: string, b: string) {
  const x = ` ${norm(a)} `, y = ` ${norm(b)} `
  return x.trim() !== '' && y.trim() !== '' && (x.includes(y) || y.includes(x))
}

export function availabilityOf(o: EligibilityOpportunity, now: Date): Availability {
  if (o.status !== 'ACTIVE') return { state: 'WITHDRAWN', message: 'This listing is no longer active' }
  if (o.closingDate && o.closingDate < now) return { state: 'DEADLINE_PASSED', message: 'The application deadline has passed' }
  if (o.openingDate && o.openingDate > now) return { state: 'NOT_YET_OPEN', message: 'Applications have not opened yet' }
  if (o.applicationCycle === 'CLOSED') return { state: 'CLOSED_ROUND', message: 'Applications are closed for this round; the next round is not announced' }
  if (o.applicationCycle === 'OPEN') return { state: 'OPEN', message: 'Applications are open' }
  if (o.applicationCycle === 'ROLLING') return { state: 'ROLLING', message: 'Applications are accepted on a rolling basis' }
  return { state: 'UNKNOWN', message: 'Whether applications are open has not been confirmed' }
}

function availability(o: EligibilityOpportunity, now: Date): RequirementResult {
  const a = availabilityOf(o, now)
  if (a.state === 'DEADLINE_PASSED' || a.state === 'WITHDRAWN') return r('availability', 'HARD', 'FAIL', a.state, a.message)
  // Being between rounds says nothing about the person, so it is not an eligibility failure.
  return r('availability', 'HARD', 'NOT_STATED', a.state, a.message)
}

function country(o: EligibilityOpportunity, p: EligibilityProfile): RequirementResult {
  const res = p.countryOfResidence, cit = p.countryOfCitizenship
  const { verdict, code } = evaluateCountry(o, { residence: res, citizenship: cit })
  const where = [res && `living in ${getCountryName(res)}`, cit && `${getCountryName(cit)} citizenship`].filter(Boolean).join(' with ')
  const msg: Record<string, string> = {
    RESIDENCE_EXCLUDED: `Residents of ${getCountryName(res ?? '')} are not eligible`,
    CITIZENSHIP_EXCLUDED: `${getCountryName(cit ?? '')} citizens are not eligible`,
    RESIDENCE_NOT_LISTED: `${getCountryName(res ?? '')} is not on the list of eligible countries`,
    CITIZENSHIP_NOT_LISTED: `${getCountryName(cit ?? '')} citizenship is not on the eligible list`,
    NEITHER_LISTED: 'Neither your country of residence nor your citizenship is on the eligible list',
    COUNTRIES_NOT_STATED: 'The provider does not state which countries are eligible',
    PROFILE_COUNTRY_MISSING: 'Add your country of residence and citizenship to check this',
    ANY_LISTED_INCOMPLETE: 'Add your citizenship: either residence or citizenship in the list qualifies',
    EXCLUSION_UNCHECKED: 'Add your country of residence and citizenship: some countries are excluded',
    ANY_LISTED_PASS: `Eligible through ${where}`,
    LISTED: `Open to applicants ${where || 'from your country'}`,
  }
  return r('country', 'HARD', verdict, code, msg[code] ?? code)
}

function education(o: EligibilityOpportunity, p: EligibilityProfile): RequirementResult {
  const min = o.minEducationLevel, max = o.maxEducationLevel
  if (!min && !max) return r('education', 'HARD', 'NOT_STATED', 'NO_RULE', 'No education level stated')
  const want = min && max ? `${label(min)} to ${label(max)}` : min ? `${label(min)} or above` : `up to ${label(max!)}`
  if (!p.educationLevel) return r('education', 'HARD', 'UNKNOWN', 'PROFILE_MISSING', `Add your education level (requires ${want})`)
  const i = EDUCATION_SCALE.indexOf(p.educationLevel)
  if (i < 0) return r('education', 'HARD', 'UNKNOWN', 'OFF_SCALE', `Requires ${want}; "${label(p.educationLevel)}" cannot be compared, so check with the provider`)
  if (min && i < EDUCATION_SCALE.indexOf(min)) return r('education', 'HARD', 'FAIL', 'BELOW_MIN', `Requires ${want}; your level is ${label(p.educationLevel)}`)
  if (max && i > EDUCATION_SCALE.indexOf(max)) return r('education', 'HARD', 'FAIL', 'ABOVE_MAX', `Requires ${want}; your level is ${label(p.educationLevel)}`)
  return r('education', 'HARD', 'PASS', 'IN_RANGE', `Your education level (${label(p.educationLevel)}) meets the requirement`)
}

function age(o: EligibilityOpportunity, p: EligibilityProfile, now: Date): RequirementResult {
  if (o.minAge == null && o.maxAge == null) return r('age', 'HARD', 'NOT_STATED', 'NO_RULE', 'No age limit stated')
  const want = o.minAge != null && o.maxAge != null ? `${o.minAge} to ${o.maxAge}` : o.minAge != null ? `${o.minAge} or older` : `up to ${o.maxAge}`
  if (!p.dateOfBirth) return r('age', 'HARD', 'UNKNOWN', 'PROFILE_MISSING', `Add your date of birth (age limit: ${want})`)
  const at = o.closingDate ?? now
  const a = ageAt(p.dateOfBirth, at)
  if ((o.minAge != null && a < o.minAge) || (o.maxAge != null && a > o.maxAge)) {
    return r('age', 'HARD', 'FAIL', 'OUT_OF_RANGE', `Age limit is ${want}; you will be ${a}${o.closingDate ? ' at the deadline' : ''}`)
  }
  return r('age', 'HARD', 'PASS', 'IN_RANGE', `Your age (${a}) is within the limit of ${want}`)
}

function gpa(o: EligibilityOpportunity, p: EligibilityProfile): RequirementResult {
  if (o.gpaRequirement == null) return r('gpa', 'STATED', 'NOT_STATED', 'NO_RULE', 'No minimum grade stated')
  const want = `${o.gpaRequirement}${o.gpaScale ? ` out of ${o.gpaScale}` : ''}`
  if (p.gpa == null) return r('gpa', 'STATED', 'UNKNOWN', 'PROFILE_MISSING', `Add your grade (minimum ${want})`)
  if (!o.gpaScale || !p.gpaScale || o.gpaScale !== p.gpaScale) {
    return r('gpa', 'STATED', 'UNKNOWN', 'SCALE_MISMATCH', `Minimum grade is ${want}; your grade uses a different scale, so check how the provider converts it`)
  }
  return p.gpa >= o.gpaRequirement
    ? r('gpa', 'STATED', 'PASS', 'MEETS', `Your grade (${p.gpa}) meets the minimum of ${want}`)
    : r('gpa', 'STATED', 'FAIL', 'BELOW', `Minimum grade is ${want}; yours is ${p.gpa}`)
}

function experience(o: EligibilityOpportunity, p: EligibilityProfile): RequirementResult {
  if (o.minExperience == null) return r('experience', 'STATED', 'NOT_STATED', 'NO_RULE', 'No experience requirement stated')
  if (p.yearsOfExperience == null) return r('experience', 'STATED', 'UNKNOWN', 'PROFILE_MISSING', `Add your years of experience (minimum ${o.minExperience})`)
  return p.yearsOfExperience >= o.minExperience
    ? r('experience', 'STATED', 'PASS', 'MEETS', `Your ${p.yearsOfExperience} years of experience meet the minimum of ${o.minExperience}`)
    : r('experience', 'STATED', 'FAIL', 'BELOW', `Requires ${o.minExperience}+ years of experience; you have ${p.yearsOfExperience}`)
}

function skills(o: EligibilityOpportunity, p: EligibilityProfile): RequirementResult {
  const need = o.requiredSkills ?? []
  if (!need.length) return r('skills', 'STATED', 'NOT_STATED', 'NO_RULE', 'No skills listed')
  if (!p.skills.length) return r('skills', 'STATED', 'UNKNOWN', 'PROFILE_MISSING', `Add your skills (looked for: ${need.join(', ')})`)
  const have = need.filter((s) => p.skills.some((u) => termsMatch(s, u)))
  const ratio = have.length / need.length
  if (ratio === 0) return r('skills', 'STATED', 'FAIL', 'NONE', `None of the listed skills (${need.join(', ')}) are in your profile`, 0)
  const missing = need.filter((s) => !have.includes(s))
  return r('skills', 'STATED', 'PASS', ratio === 1 ? 'ALL' : 'SOME',
    `You have ${have.length} of ${need.length} listed skills${missing.length ? `; missing: ${missing.join(', ')}` : ''}`, ratio)
}

function field(o: EligibilityOpportunity, p: EligibilityProfile): RequirementResult {
  const want = o.requiredFields ?? []
  if (!want.length) return r('field', 'STATED', 'NOT_STATED', 'NO_RULE', 'Open to any academic field')
  const mine = [p.fieldOfStudy, ...p.researchInterests].filter((x): x is string => !!x)
  if (!mine.length) return r('field', 'STATED', 'UNKNOWN', 'PROFILE_MISSING', `Add your field of study (focus: ${want.join(', ')})`)
  const hit = want.find((f) => mine.some((m) => termsMatch(f, m)))
  return hit
    ? r('field', 'STATED', 'PASS', 'MATCH', `Your field matches the focus on ${hit}`)
    : r('field', 'STATED', 'FAIL', 'NO_MATCH', `Focus is ${want.join(', ')}; your field may not fit`)
}

export function evaluateEligibility(o: EligibilityOpportunity, p: EligibilityProfile, now: Date): RequirementResult[] {
  return [availability(o, now), country(o, p), education(o, p), age(o, p, now), gpa(o, p), experience(o, p), skills(o, p), field(o, p)]
}
