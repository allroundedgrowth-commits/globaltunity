import type { UserProfileData } from '@/types'

export type MissingProfileField = { key: string; label: string; href: string; impact: number }

/** Missing facts ordered by how broadly they affect eligibility and matching. */
export function missingProfileFields(p: UserProfileData | null): MissingProfileField[] {
  if (!p) return []
  const fields: [boolean, MissingProfileField][] = [
    [!p.countryOfCitizenship, { key: 'citizenship', label: 'Citizenship', href: '/onboarding/1', impact: 5 }],
    [!p.educationLevel, { key: 'education', label: 'education level', href: '/onboarding/2', impact: 4 }],
    [!p.dateOfBirth, { key: 'age', label: 'date of birth', href: '/onboarding/1', impact: 3 }],
    [!p.fieldOfStudy, { key: 'field', label: 'academic field', href: '/onboarding/2', impact: 2 }],
    [p.yearsOfExperience == null, { key: 'experience', label: 'years of experience', href: '/onboarding/3', impact: 2 }],
    [p.skills.length === 0, { key: 'skills', label: 'skills', href: '/onboarding/3', impact: 1 }],
    [p.preferredCategories.length === 0, { key: 'categories', label: 'preferred categories', href: '/onboarding/5', impact: 1 }],
  ]
  return fields.filter(([missing]) => missing).map(([, field]) => field).sort((a, b) => b.impact - a.impact)
}
