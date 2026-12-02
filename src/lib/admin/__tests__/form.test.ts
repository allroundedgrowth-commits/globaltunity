import { describe, it, expect } from 'vitest'
import { formToInput, opportunityToForm } from '../form'
import { opportunityInputSchema } from '@/lib/ingest/schema'
import { makeOpportunity } from '@/test/fixtures'

const base = {
  title: 'Example Award', providerName: 'Example Org', category: 'awards', shortDescription: 'Short', fullDescription: 'Long',
  applicationUrl: 'https://example.org/apply', isInPerson: true,
}

describe('formToInput', () => {
  it('turns blanks into null and lists into arrays', () => {
    const i = formToInput({ ...base, eligibleCountries: 'ng, ke ,', minAge: '', requiredSkills: 'python, data analysis' })
    expect(i.eligibleCountries).toEqual(['NG', 'KE'])
    expect(i.minAge).toBeNull()
    expect(i.requiredSkills).toEqual(['python', 'data analysis'])
    expect(opportunityInputSchema.safeParse(i).success).toBe(true)
  })

  it('reads dates as provider wall-clock time', () => {
    const i = formToInput({ ...base, closingDate: '2026-12-04T12:00', timeZone: 'America/Chicago', sourceUrl: 'https://example.org/r', sourceCheckedAt: '2026-12-01' })
    expect(i.closingDate).toBe('2026-12-04T18:00:00.000Z')
  })

  it('can never request VERIFIED', () => {
    expect(formToInput({ ...base, verificationStatus: 'VERIFIED' }).verificationStatus).toBe('UNVERIFIED')
  })

  it('round-trips an existing record', () => {
    const o = makeOpportunity({
      title: 'Round Trip', providerName: 'P', applicationUrl: 'https://x.org', eligibleCountries: ['KE'], minAge: 18,
      closingDate: new Date('2026-12-04T18:00:00Z'), timeZone: 'America/Chicago', category: { id: 'c', slug: 'awards', name: 'A', icon: null, color: null },
    })
    const i = formToInput(opportunityToForm(o))
    expect(i).toMatchObject({ title: 'Round Trip', eligibleCountries: ['KE'], minAge: 18, closingDate: '2026-12-04T18:00:00.000Z', category: 'awards' })
  })
})
