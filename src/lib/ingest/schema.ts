// Single validation schema for every way an opportunity enters the system:
// seed files, admin forms, organisation submissions and future API/RSS sources.
// It encodes .kiro/steering/data-integrity.md so the rules are enforced, not just documented.

import { z } from 'zod'
import { isValidCountryCode } from '@/lib/utils/countries'
import { EDUCATION_LEVELS } from '@/lib/profile/schema'
import { EDUCATION_LEVEL_ORDER } from '@/types'

export const FUNDING_TYPES = ['FULLY_FUNDED', 'PARTIAL_FUNDING', 'STIPEND', 'PRIZE', 'GRANT', 'NO_FUNDING', 'UNKNOWN'] as const
/** Imports may never claim VERIFIED. Verification is an admin action. */
export const APPLICATION_CYCLES = ['OPEN', 'CLOSED', 'ROLLING', 'UNKNOWN'] as const
export const COUNTRY_MATCH = ['ALL_LISTED', 'ANY_LISTED'] as const
export const IMPORTABLE_VERIFICATION = ['PENDING', 'UNVERIFIED'] as const

const httpsUrl = z
  .string()
  .trim()
  .max(2000)
  .url()
  .refine((u) => u.startsWith('https://'), 'Only https:// links are accepted')

const text = (max: number) => z.string().trim().min(1).max(max)
const isoInstant = z
  .string()
  .datetime({ offset: true, message: 'Use an ISO 8601 timestamp with a time zone offset, e.g. 2026-03-31T23:59:00Z' })
  .transform((s) => new Date(s))
const isoDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .transform((s) => new Date(`${s}T00:00:00Z`))

/**
 * Country lists: null means "not stated by the provider" (the engine treats it as unknown).
 * ["ALL"] means explicitly open to every country. ALL cannot be mixed with codes.
 */
const countryList = z
  .array(z.string().trim().toUpperCase())
  .nullable()
  .default(null)
  .superRefine((list, ctx) => {
    if (!list) return
    if (list.includes('ALL') && list.length > 1) ctx.addIssue({ code: 'custom', message: '"ALL" cannot be combined with country codes' })
    for (const c of list) {
      if (c !== 'ALL' && !isValidCountryCode(c)) ctx.addIssue({ code: 'custom', message: `Unknown country code: ${c}` })
    }
  })
  .transform((list) => (list ? [...new Set(list)] : null))

const tagList = z.array(z.string().trim().min(1).max(80)).max(50).nullable().default(null)

const isValidTimeZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

export const opportunityInputSchema = z
  .object({
    slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(120).optional(),
    title: text(200),
    providerName: text(200),
    providerUrl: httpsUrl.nullable().default(null),
    category: z.string().trim().min(1).max(60), // category slug; must exist
    shortDescription: text(400),
    fullDescription: text(10000),
    benefits: text(3000).nullable().default(null),

    fundingType: z.enum(FUNDING_TYPES).default('UNKNOWN'),
    fundingAmount: z.number().positive().nullable().default(null),
    fundingCurrency: z.string().regex(/^[A-Z]{3}$/, 'ISO 4217 code, e.g. USD').nullable().default(null),
    fundingDetails: text(2000).nullable().default(null),

    eligibleCountries: countryList,
    eligibleCitizenship: countryList,
    excludedCountries: countryList,
    excludedCitizenship: countryList,
    countryMatch: z.enum(COUNTRY_MATCH).default('ALL_LISTED'),

    minEducationLevel: z.enum(EDUCATION_LEVELS).nullable().default(null),
    maxEducationLevel: z.enum(EDUCATION_LEVELS).nullable().default(null),
    requiredFields: tagList,
    gpaRequirement: z.number().positive().nullable().default(null),
    gpaScale: z.number().positive().max(100).nullable().default(null),
    minAge: z.number().int().min(0).max(120).nullable().default(null),
    maxAge: z.number().int().min(0).max(120).nullable().default(null),
    minExperience: z.number().int().min(0).max(60).nullable().default(null),
    requiredSkills: tagList,
    otherRequirements: text(3000).nullable().default(null),
    eligibilityNotes: text(3000).nullable().default(null),
    applicationRequirements: text(3000).nullable().default(null),

    officialUrl: httpsUrl.nullable().default(null),
    applicationUrl: httpsUrl,
    openingDate: isoInstant.nullable().default(null),
    closingDate: isoInstant.nullable().default(null),
    applicationCycle: z.enum(APPLICATION_CYCLES).default('UNKNOWN'),
    timeZone: z.string().refine(isValidTimeZone, 'Unknown IANA time zone').nullable().default(null),

    sourceUrl: httpsUrl.nullable().default(null),
    sourceOrg: text(200).nullable().default(null),
    sourceCheckedAt: isoDay.nullable().default(null),
    sourceNotes: text(3000).nullable().default(null),
    verificationStatus: z.enum(IMPORTABLE_VERIFICATION, {
      error: 'Imports may only be PENDING or UNVERIFIED. VERIFIED is set by an admin.',
    }).default('UNVERIFIED'),

    isFullyFunded: z.boolean().default(false),
    isRemote: z.boolean().default(false),
    isInPerson: z.boolean().default(true),
    isFeatured: z.boolean().default(false),
  })
  .strict()
  .superRefine((o, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message })

    // Rule: no deadline or amount unless it came from a recorded official page.
    const sourced = !!o.sourceUrl && !!o.sourceCheckedAt
    if (o.closingDate && !sourced) issue('closingDate', 'A closing date needs sourceUrl and sourceCheckedAt')
    if (o.openingDate && !sourced) issue('openingDate', 'An opening date needs sourceUrl and sourceCheckedAt')
    if (o.fundingAmount !== null && !sourced) issue('fundingAmount', 'A funding amount needs sourceUrl and sourceCheckedAt')
    if (o.closingDate && !o.timeZone) issue('timeZone', 'A closing date needs the provider time zone')
    if (o.fundingAmount !== null && !o.fundingCurrency) issue('fundingCurrency', 'A funding amount needs a currency')
    if (o.verificationStatus === 'PENDING' && !sourced) issue('verificationStatus', 'PENDING means checked against a source; add sourceUrl and sourceCheckedAt')
    if (o.sourceCheckedAt && o.sourceCheckedAt > new Date()) issue('sourceCheckedAt', 'Check date is in the future')

    if (o.isFullyFunded !== (o.fundingType === 'FULLY_FUNDED')) issue('isFullyFunded', 'Must agree with fundingType')
    if (o.minAge !== null && o.maxAge !== null && o.minAge > o.maxAge) issue('minAge', 'minAge is above maxAge')
    if (o.openingDate && o.closingDate && o.openingDate > o.closingDate) issue('openingDate', 'Opens after it closes')
    if (o.minEducationLevel && o.maxEducationLevel &&
        EDUCATION_LEVEL_ORDER.indexOf(o.minEducationLevel) > EDUCATION_LEVEL_ORDER.indexOf(o.maxEducationLevel)) {
      issue('minEducationLevel', 'Minimum education is above maximum')
    }
    if (o.countryMatch === 'ANY_LISTED' && (!o.eligibleCountries || !o.eligibleCitizenship)) {
      issue('countryMatch', 'ANY_LISTED needs both eligibleCountries and eligibleCitizenship')
    }
    if (o.applicationCycle === 'OPEN' && o.closingDate && o.closingDate < new Date()) {
      issue('applicationCycle', 'Marked OPEN but the closing date has passed')
    }
    if (o.gpaRequirement !== null && o.gpaScale === null) issue('gpaScale', 'A minimum grade needs its scale')
    if (o.gpaRequirement !== null && o.gpaScale !== null && o.gpaRequirement > o.gpaScale) issue('gpaRequirement', 'Minimum grade is above the scale')
    if (!o.isRemote && !o.isInPerson) issue('isInPerson', 'Must be remote, in person, or both')
  })

export type OpportunityInput = z.infer<typeof opportunityInputSchema>
