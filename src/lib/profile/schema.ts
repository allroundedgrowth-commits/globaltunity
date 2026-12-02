import { z } from 'zod'
import { isValidCountryCode } from '@/lib/utils/countries'

export const EDUCATION_LEVELS = ['SECONDARY', 'UNDERGRADUATE', 'POSTGRADUATE', 'PHD', 'POSTDOC', 'PROFESSIONAL', 'OTHER'] as const
export const EMPLOYMENT_STATUSES = [
  'STUDENT', 'UNEMPLOYED', 'EMPLOYED_PART_TIME', 'EMPLOYED_FULL_TIME', 'SELF_EMPLOYED', 'FREELANCE', 'RESEARCHER', 'OTHER',
] as const

// Empty strings from forms become undefined so optional fields can be skipped or cleared.
const blank = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v)
const optional = <T extends z.ZodTypeAny>(t: T) => z.preprocess(blank, t.optional())

const country = z.string().trim().toUpperCase().refine(isValidCountryCode, 'Choose a country from the list')
const tagList = z
  .array(z.string().trim().min(1).max(60))
  .max(30)
  .transform((a) => [...new Set(a)])

export const MIN_AGE_YEARS = 13

const dateOfBirth = z.preprocess(
  blank,
  z.coerce
    .date()
    .refine((d) => d < new Date(), 'Date of birth must be in the past')
    .refine((d) => new Date().getFullYear() - d.getFullYear() >= MIN_AGE_YEARS, `You must be at least ${MIN_AGE_YEARS}`)
    .refine((d) => new Date().getFullYear() - d.getFullYear() <= 110, 'Check the date of birth')
    .optional(),
)

export const personalSchema = z.object({
  countryOfResidence: country,
  countryOfCitizenship: optional(country),
  dateOfBirth,
  preferredLanguage: optional(z.string().trim().min(2).max(10)),
  timeZone: optional(z.string().trim().max(60).refine(isValidTimeZone, 'Unknown time zone')),
  locale: optional(z.string().trim().regex(/^[a-z]{2,3}(-[A-Z]{2})?$/, 'Unknown format')),
})

function isValidTimeZone(tz: string) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

export const educationSchema = z
  .object({
    educationLevel: optional(z.enum(EDUCATION_LEVELS)),
    institution: optional(z.string().trim().max(150)),
    degree: optional(z.string().trim().max(150)),
    fieldOfStudy: optional(z.string().trim().max(150)),
    graduationYear: optional(z.coerce.number().int().min(1950).max(new Date().getFullYear() + 10)),
    gpa: optional(z.coerce.number().min(0).max(100)),
    gpaScale: optional(z.coerce.number().positive().max(100)),
    researchInterests: tagList.default([]),
  })
  .superRefine((v, ctx) => {
    if (v.gpa !== undefined && v.gpaScale === undefined) {
      ctx.addIssue({ code: 'custom', path: ['gpaScale'], message: 'Choose the scale your grade uses' })
    }
    if (v.gpa !== undefined && v.gpaScale !== undefined && v.gpa > v.gpaScale) {
      ctx.addIssue({ code: 'custom', path: ['gpa'], message: 'Grade cannot be higher than the scale' })
    }
  })

export const professionalSchema = z.object({
  employmentStatus: optional(z.enum(EMPLOYMENT_STATUSES)),
  yearsOfExperience: optional(z.coerce.number().int().min(0).max(60)),
  skills: tagList.default([]),
  careerInterests: tagList.default([]),
  previousAchievements: optional(z.string().trim().max(2000)),
})

export const entrepreneurshipSchema = z.object({
  isFounder: z.coerce.boolean().default(false),
  startupStage: optional(z.string().trim().max(60)),
  businessSector: optional(z.string().trim().max(100)),
  projectInterests: tagList.default([]),
})

export const preferencesSchema = z.object({
  preferredCategories: tagList.default([]),
  preferredCountries: z.array(country).max(60).default([]),
  wantFullyFunded: z.coerce.boolean().default(false),
  wantPartialFunding: z.coerce.boolean().default(false),
  wantRemote: z.coerce.boolean().default(false),
  wantInPerson: z.coerce.boolean().default(false),
  wantLocal: z.coerce.boolean().default(false),
  wantInternational: z.coerce.boolean().default(false),
})

export const STEPS = [
  { n: 1, key: 'personal', title: 'Where are you from?', schema: personalSchema, required: true },
  { n: 2, key: 'education', title: 'Your education', schema: educationSchema, required: false },
  { n: 3, key: 'professional', title: 'Work and skills', schema: professionalSchema, required: false },
  { n: 4, key: 'entrepreneurship', title: 'Building something?', schema: entrepreneurshipSchema, required: false },
  { n: 5, key: 'preferences', title: 'What are you looking for?', schema: preferencesSchema, required: false },
] as const

export const TOTAL_STEPS = STEPS.length
export type StepNumber = (typeof STEPS)[number]['n']
