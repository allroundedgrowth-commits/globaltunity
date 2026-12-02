import type { UserProfileData } from '@/types'
import type { FormValues } from '@/components/profile/ProfileSectionForm'

const s = (v: unknown) => (v === null || v === undefined ? '' : String(v))
const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : '')

/** Maps a stored profile to plain form state. List text fields become comma-separated strings. */
export function toFormValues(p: UserProfileData | null): FormValues {
  return {
    countryOfResidence: s(p?.countryOfResidence),
    countryOfCitizenship: s(p?.countryOfCitizenship),
    dateOfBirth: day(p?.dateOfBirth ?? null),
    timeZone: s(p?.timeZone),
    locale: s(p?.locale),

    educationLevel: s(p?.educationLevel),
    institution: s(p?.institution),
    degree: s(p?.degree),
    fieldOfStudy: s(p?.fieldOfStudy),
    graduationYear: s(p?.graduationYear),
    gpa: s(p?.gpa),
    gpaScale: s(p?.gpaScale),
    researchInterests: (p?.researchInterests ?? []).join(', '),

    employmentStatus: s(p?.employmentStatus),
    yearsOfExperience: s(p?.yearsOfExperience),
    skills: (p?.skills ?? []).join(', '),
    careerInterests: (p?.careerInterests ?? []).join(', '),
    previousAchievements: s(p?.previousAchievements),

    isFounder: p?.isFounder ?? false,
    startupStage: s(p?.startupStage),
    businessSector: s(p?.businessSector),
    projectInterests: (p?.projectInterests ?? []).join(', '),

    preferredCategories: p?.preferredCategories ?? [],
    preferredCountries: p?.preferredCountries ?? [],
    wantFullyFunded: p?.wantFullyFunded ?? false,
    wantPartialFunding: p?.wantPartialFunding ?? false,
    wantRemote: p?.wantRemote ?? false,
    wantInPerson: p?.wantInPerson ?? false,
    wantLocal: p?.wantLocal ?? false,
    wantInternational: p?.wantInternational ?? false,
  }
}
