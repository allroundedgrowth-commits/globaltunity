/**
 * Globetunity Matching Engine
 *
 * Evaluates opportunity eligibility and preference alignment against a user profile.
 * Designed to be deterministic, transparent, and independently testable.
 *
 * Rules:
 * - Mandatory eligibility failures (country, citizenship, age hard limits) cannot be
 *   overridden by preference scores.
 * - Missing profile data results in UNKNOWN status, not an assumed pass.
 * - Score (0–100) reflects preference alignment only after mandatory gates pass.
 */

import type {
  OpportunityWithCategory,
  UserProfileData,
  MatchResult,
  MatchCategory,
  MatchFactor,
  EducationLevel,
} from '@/types'
import { EDUCATION_LEVEL_ORDER } from '@/types'

// ─── Helper: Education Level Comparison ──────────────────────────────────────

function educationIndex(level: EducationLevel | null | undefined): number {
  if (!level) return -1
  return EDUCATION_LEVEL_ORDER.indexOf(level)
}

function meetsEducationRequirement(
  userLevel: EducationLevel | null,
  minLevel: EducationLevel | null,
  maxLevel: EducationLevel | null
): 'PASS' | 'FAIL' | 'UNKNOWN' {
  if (!userLevel) return 'UNKNOWN'
  const userIdx = educationIndex(userLevel)
  if (minLevel && userIdx < educationIndex(minLevel)) return 'FAIL'
  if (maxLevel && userIdx > educationIndex(maxLevel)) return 'FAIL'
  return 'PASS'
}

// ─── Helper: Country Eligibility ──────────────────────────────────────────────

function checkCountryEligibility(
  userCountry: string | null,
  eligibleCountries: string[] | null,
  excludedCountries: string[] | null
): 'PASS' | 'FAIL' | 'UNKNOWN' {
  if (!userCountry) return 'UNKNOWN'

  const country = userCountry.toUpperCase()

  if (excludedCountries && excludedCountries.map((c) => c.toUpperCase()).includes(country)) {
    return 'FAIL'
  }

  if (!eligibleCountries || eligibleCountries.length === 0) return 'UNKNOWN'
  if (eligibleCountries.includes('ALL') || eligibleCountries.includes('all')) return 'PASS'

  return eligibleCountries.map((c) => c.toUpperCase()).includes(country) ? 'PASS' : 'FAIL'
}

// ─── Helper: Age Check ────────────────────────────────────────────────────────

function getUserAge(dateOfBirth: Date | null): number | null {
  if (!dateOfBirth) return null
  const today = new Date()
  let age = today.getFullYear() - dateOfBirth.getFullYear()
  const m = today.getMonth() - dateOfBirth.getMonth()
  if (m < 0 || (m === 0 && today.getDate() < dateOfBirth.getDate())) age--
  return age
}

// ─── Main Engine ──────────────────────────────────────────────────────────────

export function calculateMatch(
  opportunity: OpportunityWithCategory,
  profile: UserProfileData
): MatchResult {
  const factors: MatchFactor[] = []
  let mandatoryFail = false
  let preferenceScore = 0
  let preferenceWeightTotal = 0

  const whyMatch: string[] = []
  const needsConfirmation: string[] = []
  const whyNotQualify: string[] = []

  // Check if deadline has passed
  if (opportunity.closingDate && new Date(opportunity.closingDate) < new Date()) {
    return {
      score: 0,
      category: 'NOT_ELIGIBLE',
      factors: [{
        criterion: 'Application Deadline',
        status: 'FAIL',
        message: 'Application deadline has passed',
        isMandatory: true,
        weight: 100,
      }],
      whyMatch: [],
      needsConfirmation: [],
      whyNotQualify: ['Application deadline has passed'],
      calculatedAt: new Date().toISOString(),
    }
  }

  // ── 1. Country of Residence (mandatory) ──────────────────────────────────
  {
    const status = checkCountryEligibility(
      profile.countryOfResidence,
      opportunity.eligibleCountries,
      opportunity.excludedCountries
    )

    const factor: MatchFactor = {
      criterion: 'Country of Residence',
      status,
      isMandatory: true,
      weight: 25,
      message:
        status === 'PASS'
          ? `Your country (${profile.countryOfResidence}) is eligible`
          : status === 'FAIL'
          ? `Your country (${profile.countryOfResidence}) is not eligible for this opportunity`
          : 'Country of residence not set in your profile',
    }

    factors.push(factor)

    if (status === 'FAIL') {
      mandatoryFail = true
      whyNotQualify.push(factor.message)
    } else if (status === 'UNKNOWN') {
      needsConfirmation.push('Set your country of residence in your profile to confirm eligibility')
    } else {
      whyMatch.push(factor.message)
    }
  }

  // ── 2. Citizenship (mandatory if specified) ───────────────────────────────
  if (opportunity.eligibleCitizenship && opportunity.eligibleCitizenship.length > 0) {
    const status = checkCountryEligibility(
      profile.countryOfCitizenship,
      opportunity.eligibleCitizenship,
      null
    )

    const factor: MatchFactor = {
      criterion: 'Citizenship',
      status,
      isMandatory: true,
      weight: 20,
      message:
        status === 'PASS'
          ? `Your citizenship (${profile.countryOfCitizenship}) meets requirements`
          : status === 'FAIL'
          ? `Citizenship requirement not met — required: ${opportunity.eligibleCitizenship.join(', ')}`
          : 'Citizenship not set in your profile',
    }

    factors.push(factor)

    if (status === 'FAIL') {
      mandatoryFail = true
      whyNotQualify.push(factor.message)
    } else if (status === 'UNKNOWN') {
      needsConfirmation.push('Confirm your citizenship in your profile')
    } else {
      whyMatch.push(factor.message)
    }
  }

  // ── 3. Education Level (mandatory if specified) ───────────────────────────
  if (opportunity.minEducationLevel || opportunity.maxEducationLevel) {
    const status = meetsEducationRequirement(
      profile.educationLevel,
      opportunity.minEducationLevel,
      opportunity.maxEducationLevel
    )

    const reqText = [
      opportunity.minEducationLevel ? `at least ${opportunity.minEducationLevel}` : '',
      opportunity.maxEducationLevel ? `at most ${opportunity.maxEducationLevel}` : '',
    ]
      .filter(Boolean)
      .join(', ')

    const factor: MatchFactor = {
      criterion: 'Education Level',
      status,
      isMandatory: true,
      weight: 20,
      message:
        status === 'PASS'
          ? `Your education level (${profile.educationLevel}) meets requirements`
          : status === 'FAIL'
          ? `Education requirement not met — requires ${reqText}`
          : 'Education level not set in your profile',
    }

    factors.push(factor)

    if (status === 'FAIL') {
      mandatoryFail = true
      whyNotQualify.push(factor.message)
    } else if (status === 'UNKNOWN') {
      needsConfirmation.push('Set your education level to check this requirement')
    } else {
      whyMatch.push(factor.message)
    }
  }

  // ── 4. Age (mandatory if specified) ──────────────────────────────────────
  if (opportunity.minAge || opportunity.maxAge) {
    const age = getUserAge(profile.dateOfBirth)
    let status: MatchFactor['status'] = 'UNKNOWN'
    let message = 'Date of birth not set — age requirement cannot be verified'

    if (age !== null) {
      const tooYoung = opportunity.minAge && age < opportunity.minAge
      const tooOld = opportunity.maxAge && age > opportunity.maxAge
      status = tooYoung || tooOld ? 'FAIL' : 'PASS'
      message =
        status === 'FAIL'
          ? `Age requirement not met — requires ${opportunity.minAge ? `${opportunity.minAge}+` : ''}${opportunity.maxAge ? ` up to ${opportunity.maxAge}` : ''}`
          : `Age (${age}) meets requirements`
    }

    const factor: MatchFactor = { criterion: 'Age', status, isMandatory: true, weight: 15, message }
    factors.push(factor)

    if (status === 'FAIL') {
      mandatoryFail = true
      whyNotQualify.push(message)
    } else if (status === 'UNKNOWN') {
      needsConfirmation.push(message)
    } else {
      whyMatch.push(message)
    }
  }

  // ── 5. GPA (advisory if specified, mandatory only if strict) ─────────────
  if (opportunity.gpaRequirement) {
    const status =
      profile.gpa === null
        ? 'UNKNOWN'
        : profile.gpa >= opportunity.gpaRequirement
        ? 'PASS'
        : 'FAIL'

    const factor: MatchFactor = {
      criterion: 'Academic Performance (GPA)',
      status,
      isMandatory: false,
      weight: 8,
      message:
        status === 'PASS'
          ? `GPA (${profile.gpa}) meets minimum requirement of ${opportunity.gpaRequirement}`
          : status === 'FAIL'
          ? `GPA requirement not met — minimum ${opportunity.gpaRequirement} required`
          : `GPA not provided — minimum ${opportunity.gpaRequirement} required`,
    }

    factors.push(factor)

    if (status === 'PASS') {
      preferenceScore += factor.weight
      whyMatch.push(factor.message)
    } else if (status === 'UNKNOWN') {
      needsConfirmation.push(factor.message)
    } else {
      whyNotQualify.push(factor.message)
    }
    preferenceWeightTotal += factor.weight
  }

  // ── 6. Field of Study (preference) ───────────────────────────────────────
  if (opportunity.requiredFields && opportunity.requiredFields.length > 0) {
    const userField = profile.fieldOfStudy?.toLowerCase() || ''
    const researchInterests = profile.researchInterests?.map((r) => r.toLowerCase()) || []

    const matches = opportunity.requiredFields.some(
      (f) =>
        userField.includes(f.toLowerCase()) ||
        researchInterests.some((r) => r.includes(f.toLowerCase()) || f.toLowerCase().includes(r))
    )

    const status = !userField && researchInterests.length === 0 ? 'UNKNOWN' : matches ? 'PASS' : 'PARTIAL'

    const factor: MatchFactor = {
      criterion: 'Academic Field',
      status,
      isMandatory: false,
      weight: 12,
      message:
        status === 'PASS'
          ? `Your field (${profile.fieldOfStudy}) aligns with opportunity requirements`
          : status === 'PARTIAL'
          ? `Field may not fully align — opportunity favors: ${opportunity.requiredFields.join(', ')}`
          : 'Field of study not set in your profile',
    }

    factors.push(factor)

    if (status === 'PASS') {
      preferenceScore += factor.weight
      whyMatch.push(factor.message)
    } else if (status === 'UNKNOWN') {
      needsConfirmation.push(factor.message)
    } else {
      needsConfirmation.push(factor.message)
    }
    preferenceWeightTotal += factor.weight
  }

  // ── 7. Skills (preference) ────────────────────────────────────────────────
  if (opportunity.requiredSkills && opportunity.requiredSkills.length > 0 && profile.skills.length > 0) {
    const userSkillsLower = profile.skills.map((s) => s.toLowerCase())
    const matchedSkills = opportunity.requiredSkills.filter((s) =>
      userSkillsLower.some((us) => us.includes(s.toLowerCase()) || s.toLowerCase().includes(us))
    )
    const matchRatio = matchedSkills.length / opportunity.requiredSkills.length
    const status = matchRatio >= 0.5 ? 'PASS' : matchRatio > 0 ? 'PARTIAL' : 'FAIL'

    const factor: MatchFactor = {
      criterion: 'Skills',
      status,
      isMandatory: false,
      weight: 10,
      message:
        matchedSkills.length > 0
          ? `${matchedSkills.length} of ${opportunity.requiredSkills.length} required skills matched`
          : `Skills gap — required: ${opportunity.requiredSkills.join(', ')}`,
    }

    factors.push(factor)

    if (status === 'PASS' || status === 'PARTIAL') {
      preferenceScore += factor.weight * matchRatio
      if (status === 'PASS') whyMatch.push(factor.message)
    }
    preferenceWeightTotal += factor.weight
  }

  // ── 8. Experience (advisory) ──────────────────────────────────────────────
  if (opportunity.minExperience) {
    const userExp = profile.yearsOfExperience
    const status =
      userExp === null ? 'UNKNOWN' : userExp >= opportunity.minExperience ? 'PASS' : 'FAIL'

    const factor: MatchFactor = {
      criterion: 'Professional Experience',
      status,
      isMandatory: false,
      weight: 8,
      message:
        status === 'PASS'
          ? `${userExp} years experience meets minimum requirement`
          : status === 'FAIL'
          ? `Minimum ${opportunity.minExperience} years experience required`
          : 'Years of experience not set in your profile',
    }

    factors.push(factor)

    if (status === 'PASS') {
      preferenceScore += factor.weight
      whyMatch.push(factor.message)
    } else if (status === 'UNKNOWN') {
      needsConfirmation.push(factor.message)
    }
    preferenceWeightTotal += factor.weight
  }

  // ── 9. Funding preferences (soft boost) ──────────────────────────────────
  if (opportunity.isFullyFunded && profile.wantFullyFunded) {
    preferenceScore += 5
    whyMatch.push('Fully funded — matches your funding preference')
  }
  if (opportunity.isRemote && profile.wantRemote) {
    preferenceScore += 5
    whyMatch.push('Remote participation — matches your preferences')
  }

  // ── 10. Category preference ───────────────────────────────────────────────
  if (profile.preferredCategories.length > 0) {
    const catMatch = profile.preferredCategories.includes(opportunity.category.slug)
    if (catMatch) {
      preferenceScore += 5
      whyMatch.push(`Matches your preferred category: ${opportunity.category.name}`)
    }
  }

  // ─── Compute final score ──────────────────────────────────────────────────

  if (mandatoryFail) {
    return {
      score: 0,
      category: 'NOT_ELIGIBLE',
      factors,
      whyMatch,
      needsConfirmation,
      whyNotQualify,
      calculatedAt: new Date().toISOString(),
    }
  }

  // Check for mandatory unknowns (country and education are most critical)
  const criticalUnknowns = factors.filter(
    (f) => f.isMandatory && f.status === 'UNKNOWN'
  )

  // Compute preference score as percentage
  const prefNorm =
    preferenceWeightTotal > 0
      ? Math.min(100, Math.round((preferenceScore / preferenceWeightTotal) * 100))
      : 50 // neutral if no preference criteria

  // Build overall score: mandatory passes + preference alignment
  const mandatoryPassCount = factors.filter((f) => f.isMandatory && f.status === 'PASS').length
  const mandatoryTotalCount = factors.filter((f) => f.isMandatory).length
  const mandatoryBonus = mandatoryTotalCount > 0 ? (mandatoryPassCount / mandatoryTotalCount) * 60 : 60

  const finalScore = Math.min(100, Math.round(mandatoryBonus * 0.6 + prefNorm * 0.4))

  let category: MatchCategory
  if (criticalUnknowns.length > 1) {
    category = 'ELIGIBILITY_UNKNOWN'
  } else if (finalScore >= 75) {
    category = 'ELIGIBLE'
  } else if (finalScore >= 55) {
    category = 'STRONG_MATCH'
  } else if (finalScore >= 35) {
    category = 'POTENTIAL_MATCH'
  } else {
    category = 'ELIGIBILITY_UNKNOWN'
  }

  return {
    score: finalScore,
    category,
    factors,
    whyMatch,
    needsConfirmation,
    whyNotQualify,
    calculatedAt: new Date().toISOString(),
  }
}
