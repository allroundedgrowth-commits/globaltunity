import { describe, it, expect } from 'vitest'
import { opportunityInputSchema } from '../schema'
import { dedupeKey, urlKey } from '../keys'

const base = {
  title: 'Example Scholarship',
  providerName: 'Example Org',
  category: 'scholarships',
  shortDescription: 'Short.',
  fullDescription: 'Long.',
  applicationUrl: 'https://example.org/apply',
}
const sourced = { sourceUrl: 'https://example.org/rules', sourceCheckedAt: '2026-12-01' }
const errors = (input: object) => {
  const r = opportunityInputSchema.safeParse(input)
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)
}

describe('opportunityInputSchema data-integrity rules', () => {
  it('accepts a minimal record and defaults to UNVERIFIED with unknown round', () => {
    const r = opportunityInputSchema.parse(base)
    expect(r.verificationStatus).toBe('UNVERIFIED')
    expect(r.applicationCycle).toBe('UNKNOWN')
    expect(r.eligibleCountries).toBeNull()
  })

  it('rejects VERIFIED from any import', () => {
    expect(errors({ ...base, verificationStatus: 'VERIFIED' }).join()).toMatch(/VERIFIED is set by an admin/)
  })

  it('rejects a deadline or amount without a recorded source', () => {
    expect(errors({ ...base, closingDate: '2027-01-01T00:00:00Z', timeZone: 'UTC' }).join()).toMatch(/closingDate: A closing date needs sourceUrl/)
    expect(errors({ ...base, fundingAmount: 500, fundingCurrency: 'USD' }).join()).toMatch(/fundingAmount/)
    expect(errors({ ...base, ...sourced, closingDate: '2027-01-01T00:00:00Z', timeZone: 'UTC' })).toEqual([])
  })

  it('requires a time zone with a deadline and a currency with an amount', () => {
    expect(errors({ ...base, ...sourced, closingDate: '2027-01-01T00:00:00Z' }).join()).toMatch(/timeZone/)
    expect(errors({ ...base, ...sourced, fundingAmount: 10 }).join()).toMatch(/fundingCurrency/)
  })

  it('rejects non-https links, unknown countries and ALL mixed with codes', () => {
    expect(errors({ ...base, applicationUrl: 'http://example.org' }).join()).toMatch(/https/)
    expect(errors({ ...base, eligibleCountries: ['NG', 'ZZ'] }).join()).toMatch(/Unknown country code: ZZ/)
    expect(errors({ ...base, eligibleCountries: ['ALL', 'NG'] }).join()).toMatch(/cannot be combined/)
  })

  it('rejects inconsistent records', () => {
    expect(errors({ ...base, isFullyFunded: true }).join()).toMatch(/isFullyFunded/)
    expect(errors({ ...base, minAge: 40, maxAge: 30 }).join()).toMatch(/minAge/)
    expect(errors({ ...base, minEducationLevel: 'PHD', maxEducationLevel: 'UNDERGRADUATE' }).join()).toMatch(/Minimum education/)
    expect(errors({ ...base, countryMatch: 'ANY_LISTED', eligibleCountries: ['NG'] }).join()).toMatch(/ANY_LISTED/)
    expect(errors({ ...base, isRemote: false, isInPerson: false }).join()).toMatch(/remote, in person/)
    expect(errors({ ...base, unknownField: 1 }).join()).toMatch(/Unrecognized key/)
  })

  it('rejects PENDING without a source and OPEN rounds whose deadline has passed', () => {
    expect(errors({ ...base, verificationStatus: 'PENDING' }).join()).toMatch(/PENDING means checked/)
    expect(errors({ ...base, ...sourced, applicationCycle: 'OPEN', closingDate: '2020-01-01T00:00:00Z', timeZone: 'UTC' }).join()).toMatch(/applicationCycle/)
  })
})

describe('dedupe keys', () => {
  it('ignores cycle years, case and punctuation', () => {
    expect(dedupeKey('Hult Prize 2025', 'Hult Prize Foundation')).toBe(dedupeKey('HULT PRIZE – 2026/27', 'hult prize foundation'))
    expect(dedupeKey('Chevening Scholarship 2025-26', 'FCDO')).toBe(dedupeKey('Chevening Scholarship', 'FCDO'))
  })
  it('keeps different programmes apart', () => {
    expect(dedupeKey('Gates Cambridge Scholarship', 'Gates Cambridge Trust')).not.toBe(dedupeKey('Gates Cambridge Fellowship', 'Gates Cambridge Trust'))
  })
  it('normalises application URLs to host and path', () => {
    expect(urlKey('https://www.Example.org/apply/')).toBe(urlKey('https://example.org/apply?ref=x'))
  })
})
