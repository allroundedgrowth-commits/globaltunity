// Test fixtures: complete, neutral records that tests override field by field.

import type { OpportunityWithCategory, UserProfileData } from '@/types'

let n = 0

export function makeOpportunity(o: Partial<OpportunityWithCategory> = {}): OpportunityWithCategory {
  n++
  return {
    id: `id${String(n).padStart(4, '0')}`, slug: `s${n}`, title: `T${n}`, providerName: 'P', providerUrl: null, categoryId: 'c',
    category: { id: 'c', slug: 'scholarships', name: 'Scholarships', icon: null, color: null },
    shortDescription: '', fullDescription: '', benefits: null, fundingType: 'UNKNOWN', fundingAmount: null, fundingCurrency: null,
    fundingDetails: null, eligibleCountries: null, eligibleCitizenship: null, excludedCountries: null, excludedCitizenship: null,
    countryMatch: 'ALL_LISTED', minEducationLevel: null, maxEducationLevel: null, requiredFields: null, gpaRequirement: null,
    gpaScale: null, minAge: null, maxAge: null, minExperience: null, requiredSkills: null, otherRequirements: null,
    applicationRequirements: null, officialUrl: null, applicationUrl: 'https://example.org', openingDate: null, closingDate: null,
    timeZone: null, applicationCycle: 'UNKNOWN', eligibilityNotes: null, verificationStatus: 'UNVERIFIED', lastVerifiedAt: null,
    sourceUrl: null, sourceOrg: null, sourceCheckedAt: null, sourceNotes: null, isInPerson: true, status: 'ACTIVE',
    isFullyFunded: false, isRemote: false, isFeatured: false, viewCount: 0, createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...o,
  }
}

export function makeProfile(p: Partial<UserProfileData> = {}): UserProfileData {
  return {
    id: 'p', userId: 'u', countryOfResidence: null, countryOfCitizenship: null, dateOfBirth: null, preferredLanguage: 'en',
    timeZone: null, locale: null, displayCurrency: null, lastSeenAt: null, previousSeenAt: null, educationLevel: null, institution: null, degree: null,
    fieldOfStudy: null, graduationYear: null, gpa: null, gpaScale: null, researchInterests: [], employmentStatus: null,
    yearsOfExperience: null, skills: [], careerInterests: [], previousAchievements: null, isFounder: false, startupStage: null,
    businessSector: null, projectInterests: [], preferredCategories: [], preferredCountries: [], wantFullyFunded: false,
    wantPartialFunding: false, wantRemote: false, wantInPerson: false, wantLocal: false, wantInternational: false,
    onboardingComplete: false, onboardingStep: 0,
    ...p,
  }
}
