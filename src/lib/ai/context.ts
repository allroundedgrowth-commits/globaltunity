// Builds what the assistant is allowed to know. Pure, so the privacy rule is testable:
// the profile subset never includes name, email, date of birth or free-text achievements.

import { getCountryName } from '@/lib/utils/countries'
import { EDUCATION_LEVEL_LABELS, FUNDING_TYPE_LABELS, VERIFICATION_LABELS, type MatchResult, type OpportunityWithCategory, type UserProfileData } from '@/types'

export interface ProfileSubset {
  residence: string | null
  citizenship: string | null
  /** Age band only, never the date of birth. */
  ageBand: string | null
  educationLevel: string | null
  fieldOfStudy: string | null
  yearsOfExperience: number | null
  skills: string[]
  preferredCategories: string[]
}

export function profileSubset(p: UserProfileData, now: Date): ProfileSubset {
  let ageBand: string | null = null
  if (p.dateOfBirth) {
    const a = now.getUTCFullYear() - p.dateOfBirth.getUTCFullYear()
    const lo = Math.floor(a / 5) * 5
    ageBand = `${lo}-${lo + 4}`
  }
  return {
    residence: p.countryOfResidence ? getCountryName(p.countryOfResidence) : null,
    citizenship: p.countryOfCitizenship ? getCountryName(p.countryOfCitizenship) : null,
    ageBand,
    educationLevel: p.educationLevel ? EDUCATION_LEVEL_LABELS[p.educationLevel] : null,
    fieldOfStudy: p.fieldOfStudy,
    yearsOfExperience: p.yearsOfExperience,
    skills: p.skills.slice(0, 20),
    preferredCategories: p.preferredCategories,
  }
}

const v = (x: unknown) => (x === null || x === undefined || (Array.isArray(x) && !x.length) ? 'Not stated' : Array.isArray(x) ? x.join(', ') : String(x))
const countries = (l: string[] | null) => (l === null ? 'Not stated' : l.includes('ALL') ? 'All countries' : l.map(getCountryName).join(', '))

/** The official record as labelled text. Only stored fields, nothing derived. */
export function opportunityBlock(o: OpportunityWithCategory): string {
  return [
    `Title: ${o.title}`,
    `Provider: ${o.providerName}`,
    `Type: ${o.category.name}`,
    `Verification status: ${VERIFICATION_LABELS[o.verificationStatus]}`,
    `Summary: ${o.shortDescription}`,
    `Description: ${o.fullDescription}`,
    `Funding: ${o.fundingType === 'UNKNOWN' ? 'Not stated' : FUNDING_TYPE_LABELS[o.fundingType]}${o.fundingAmount ? ` (${o.fundingAmount} ${o.fundingCurrency})` : ''}`,
    `Funding details: ${v(o.fundingDetails)}`,
    `Eligible countries of residence: ${countries(o.eligibleCountries)}`,
    `Eligible citizenships: ${o.eligibleCitizenship ? countries(o.eligibleCitizenship) : 'No citizenship rule stated'}`,
    `Residence OR citizenship is enough: ${o.countryMatch === 'ANY_LISTED' ? 'yes' : 'no'}`,
    `Excluded residents: ${countries(o.excludedCountries)}`,
    `Excluded citizens: ${countries(o.excludedCitizenship)}`,
    `Education: ${o.minEducationLevel ? EDUCATION_LEVEL_LABELS[o.minEducationLevel] + ' or above' : 'Not stated'}${o.maxEducationLevel ? `, up to ${EDUCATION_LEVEL_LABELS[o.maxEducationLevel]}` : ''}`,
    `Age: ${o.minAge ?? '-'} to ${o.maxAge ?? '-'}`,
    `Minimum experience (years): ${v(o.minExperience)}`,
    `Minimum grade: ${o.gpaRequirement ? `${o.gpaRequirement} out of ${o.gpaScale}` : 'Not stated'}`,
    `Skills: ${v(o.requiredSkills)}`,
    `Fields: ${v(o.requiredFields)}`,
    `Eligibility notes: ${v(o.eligibilityNotes)}`,
    `Other conditions: ${v(o.otherRequirements)}`,
    `What to submit: ${v(o.applicationRequirements)}`,
    `Application round: ${o.applicationCycle}`,
    `Closing date (UTC): ${o.closingDate ? o.closingDate.toISOString() : 'Not stated'}${o.timeZone ? ` (provider time zone ${o.timeZone})` : ''}`,
    `Official application link: ${o.applicationUrl}`,
    `Source notes: ${v(o.sourceNotes)}`,
  ].join('\n')
}

export function matchBlock(m: MatchResult): string {
  return [
    `Category: ${m.category}`,
    `Score: ${m.score}/100`,
    `Why they match: ${v(m.whyMatch)}`,
    `Needs confirmation: ${v(m.needsConfirmation)}`,
    `Why they may not qualify: ${v(m.whyNotQualify)}`,
  ].join('\n')
}

export function profileBlock(s: ProfileSubset): string {
  return Object.entries(s).map(([k, x]) => `${k}: ${v(x)}`).join('\n')
}
