// Converts the admin form's flat string values into the import schema's input, and back.
// Pure, so the conversion is unit tested.

import { utcToZoned, zonedToUtc } from '@/lib/utils/time'
import type { OpportunityWithCategory } from '@/types'

export type AdminForm = Record<string, string | boolean>

const txt = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
const num = (v: unknown) => (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v)) ? Number(v) : null)
const list = (v: unknown) => {
  const t = txt(v)
  return t ? t.split(',').map((s) => s.trim()).filter(Boolean) : null
}
const codes = (v: unknown) => list(v)?.map((c) => c.toUpperCase()) ?? null

/** Dates are entered as wall-clock time in the provider's time zone and stored as UTC. */
function instant(v: unknown, tz: string | null) {
  const t = txt(v)
  if (!t) return null
  return zonedToUtc(t, tz ?? 'UTC').toISOString()
}

export function formToInput(f: AdminForm): Record<string, unknown> {
  const tz = txt(f.timeZone)
  const out: Record<string, unknown> = {
    slug: txt(f.slug) ?? undefined,
    title: txt(f.title) ?? '',
    providerName: txt(f.providerName) ?? '',
    providerUrl: txt(f.providerUrl),
    category: txt(f.category) ?? '',
    shortDescription: txt(f.shortDescription) ?? '',
    fullDescription: txt(f.fullDescription) ?? '',
    benefits: txt(f.benefits),
    fundingType: txt(f.fundingType) ?? 'UNKNOWN',
    fundingAmount: num(f.fundingAmount),
    fundingCurrency: txt(f.fundingCurrency)?.toUpperCase() ?? null,
    fundingDetails: txt(f.fundingDetails),
    eligibleCountries: codes(f.eligibleCountries),
    eligibleCitizenship: codes(f.eligibleCitizenship),
    excludedCountries: codes(f.excludedCountries),
    excludedCitizenship: codes(f.excludedCitizenship),
    countryMatch: f.countryMatch === 'ANY_LISTED' ? 'ANY_LISTED' : 'ALL_LISTED',
    minEducationLevel: txt(f.minEducationLevel),
    maxEducationLevel: txt(f.maxEducationLevel),
    requiredFields: list(f.requiredFields),
    gpaRequirement: num(f.gpaRequirement),
    gpaScale: num(f.gpaScale),
    minAge: num(f.minAge),
    maxAge: num(f.maxAge),
    minExperience: num(f.minExperience),
    requiredSkills: list(f.requiredSkills),
    otherRequirements: txt(f.otherRequirements),
    eligibilityNotes: txt(f.eligibilityNotes),
    applicationRequirements: txt(f.applicationRequirements),
    officialUrl: txt(f.officialUrl),
    applicationUrl: txt(f.applicationUrl) ?? '',
    openingDate: instant(f.openingDate, tz),
    closingDate: instant(f.closingDate, tz),
    timeZone: tz,
    applicationCycle: txt(f.applicationCycle) ?? 'UNKNOWN',
    sourceUrl: txt(f.sourceUrl),
    sourceOrg: txt(f.sourceOrg),
    sourceCheckedAt: txt(f.sourceCheckedAt),
    sourceNotes: txt(f.sourceNotes),
    verificationStatus: f.verificationStatus === 'PENDING' ? 'PENDING' : 'UNVERIFIED',
    isFullyFunded: f.fundingType === 'FULLY_FUNDED',
    isRemote: f.isRemote === true,
    isInPerson: f.isInPerson === true,
    isFeatured: f.isFeatured === true,
  }
  return out
}

const s = (v: unknown) => (v === null || v === undefined ? '' : String(v))
const j = (v: string[] | null) => (v ? v.join(', ') : '')

export function opportunityToForm(o: OpportunityWithCategory): AdminForm {
  const tz = o.timeZone ?? 'UTC'
  return {
    slug: o.slug, title: o.title, providerName: o.providerName, providerUrl: s(o.providerUrl), category: o.category.slug,
    shortDescription: o.shortDescription, fullDescription: o.fullDescription, benefits: s(o.benefits),
    fundingType: o.fundingType, fundingAmount: s(o.fundingAmount), fundingCurrency: s(o.fundingCurrency), fundingDetails: s(o.fundingDetails),
    eligibleCountries: j(o.eligibleCountries), eligibleCitizenship: j(o.eligibleCitizenship), excludedCountries: j(o.excludedCountries),
    excludedCitizenship: j(o.excludedCitizenship), countryMatch: o.countryMatch,
    minEducationLevel: s(o.minEducationLevel), maxEducationLevel: s(o.maxEducationLevel), requiredFields: j(o.requiredFields),
    gpaRequirement: s(o.gpaRequirement), gpaScale: s(o.gpaScale), minAge: s(o.minAge), maxAge: s(o.maxAge), minExperience: s(o.minExperience),
    requiredSkills: j(o.requiredSkills), otherRequirements: s(o.otherRequirements), eligibilityNotes: s(o.eligibilityNotes),
    applicationRequirements: s(o.applicationRequirements), officialUrl: s(o.officialUrl), applicationUrl: o.applicationUrl,
    openingDate: o.openingDate ? utcToZoned(o.openingDate, tz) : '', closingDate: o.closingDate ? utcToZoned(o.closingDate, tz) : '',
    timeZone: s(o.timeZone), applicationCycle: o.applicationCycle,
    sourceUrl: s(o.sourceUrl), sourceOrg: s(o.sourceOrg), sourceCheckedAt: o.sourceCheckedAt ? o.sourceCheckedAt.toISOString().slice(0, 10) : '',
    sourceNotes: s(o.sourceNotes), verificationStatus: o.verificationStatus === 'UNVERIFIED' ? 'UNVERIFIED' : 'PENDING',
    isRemote: o.isRemote, isInPerson: o.isInPerson, isFeatured: o.isFeatured,
  }
}

export const EMPTY_FORM: AdminForm = { countryMatch: 'ALL_LISTED', fundingType: 'UNKNOWN', applicationCycle: 'UNKNOWN', verificationStatus: 'UNVERIFIED', isInPerson: true, isRemote: false, isFeatured: false }
