import fc from 'fast-check'
import { makeOpportunity, makeProfile } from '@/test/fixtures'
import type { EducationLevel } from '@/types'

export const NOW = new Date('2026-12-02T12:00:00Z')

const code = fc.constantFrom('NG', 'IN', 'BR', 'GB', 'US', 'KZ', 'PH', 'EG', 'FR', 'NP')
const codes = fc.uniqueArray(code as fc.Arbitrary<string>, { minLength: 1, maxLength: 4 })
const countryList = fc.option(fc.oneof(fc.constant(['ALL'] as string[]), codes), { nil: null })
const level = fc.constantFrom<EducationLevel>('SECONDARY', 'UNDERGRADUATE', 'POSTGRADUATE', 'PHD', 'POSTDOC', 'PROFESSIONAL', 'OTHER')
const scaleLevel = fc.constantFrom<EducationLevel>('SECONDARY', 'UNDERGRADUATE', 'POSTGRADUATE', 'PHD', 'POSTDOC')
const terms = fc.uniqueArray(fc.constantFrom('python', 'data analysis', 'public health', 'engineering', 'law', 'teaching', 'open source'), { maxLength: 3 })
const day = (min: string, max: string) => fc.date({ min: new Date(min), max: new Date(max), noInvalidDate: true })

export const arbOpportunity = fc
  .record({
    eligibleCountries: countryList,
    eligibleCitizenship: fc.option(codes, { nil: null }),
    excludedCountries: fc.option(fc.uniqueArray(code as fc.Arbitrary<string>, { maxLength: 2 }), { nil: null }),
    excludedCitizenship: fc.option(fc.uniqueArray(code as fc.Arbitrary<string>, { maxLength: 2 }), { nil: null }),
    countryMatch: fc.constantFrom('ALL_LISTED' as const, 'ANY_LISTED' as const),
    minEducationLevel: fc.option(scaleLevel, { nil: null }),
    maxEducationLevel: fc.option(scaleLevel, { nil: null }),
    minAge: fc.option(fc.integer({ min: 16, max: 40 }), { nil: null }),
    maxAge: fc.option(fc.integer({ min: 25, max: 70 }), { nil: null }),
    minExperience: fc.option(fc.integer({ min: 0, max: 10 }), { nil: null }),
    gpaRequirement: fc.option(fc.constantFrom(2.5, 3, 3.5), { nil: null }),
    requiredSkills: fc.option(terms, { nil: null }),
    requiredFields: fc.option(terms, { nil: null }),
    closingDate: fc.option(day('2026-06-01', '2027-12-31'), { nil: null }),
    applicationCycle: fc.constantFrom('OPEN' as const, 'CLOSED' as const, 'ROLLING' as const, 'UNKNOWN' as const),
    fundingType: fc.constantFrom('FULLY_FUNDED' as const, 'STIPEND' as const, 'NO_FUNDING' as const, 'UNKNOWN' as const),
    isRemote: fc.boolean(),
    categorySlug: fc.constantFrom('scholarships', 'fellowships', 'internships'),
  })
  .map((r) => {
    const { categorySlug, ...o } = r
    return makeOpportunity({
      ...o,
      gpaScale: o.gpaRequirement ? 4 : null,
      isFullyFunded: o.fundingType === 'FULLY_FUNDED',
      isInPerson: !o.isRemote,
      category: { id: categorySlug, slug: categorySlug, name: categorySlug, icon: null, color: null },
    })
  })

export const arbProfile = fc
  .record({
    countryOfResidence: fc.option(code, { nil: null }),
    countryOfCitizenship: fc.option(code, { nil: null }),
    dateOfBirth: fc.option(day('1950-01-01', '2010-12-31'), { nil: null }),
    educationLevel: fc.option(level, { nil: null }),
    gpa: fc.option(fc.constantFrom(2, 3, 3.8), { nil: null }),
    yearsOfExperience: fc.option(fc.integer({ min: 0, max: 20 }), { nil: null }),
    skills: terms,
    fieldOfStudy: fc.option(fc.constantFrom('Public Health', 'Law', 'Engineering'), { nil: null }),
    researchInterests: terms,
    preferredCategories: fc.uniqueArray(fc.constantFrom('scholarships', 'fellowships', 'internships'), { maxLength: 2 }),
    wantFullyFunded: fc.boolean(),
    wantPartialFunding: fc.boolean(),
    wantRemote: fc.boolean(),
    wantInPerson: fc.boolean(),
  })
  .map((p) => makeProfile({ ...p, gpaScale: p.gpa != null ? 4 : null }))

/** Profile fields that can be cleared to "missing". */
export const CLEARABLE = [
  'countryOfResidence', 'countryOfCitizenship', 'dateOfBirth', 'educationLevel', 'gpa', 'yearsOfExperience', 'fieldOfStudy',
] as const
