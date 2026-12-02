import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { educationMatches, fieldMatches, listFilter, paginate, scalarWhere, sortItems } from '../filter'
import { parseSearchParams } from '../params'
import type { OpportunityWithCategory } from '@/types'

let n = 0
function opp(o: Partial<OpportunityWithCategory> = {}): OpportunityWithCategory {
  n++
  return {
    id: `id${String(n).padStart(3, '0')}`, slug: `s${n}`, title: `T${n}`, providerName: 'P', providerUrl: null, categoryId: 'c',
    category: { id: 'c', slug: 'scholarships', name: 'Scholarships', icon: null, color: null },
    shortDescription: '', fullDescription: '', benefits: null, fundingType: 'UNKNOWN', fundingAmount: null, fundingCurrency: null,
    fundingDetails: null, eligibleCountries: null, eligibleCitizenship: null, excludedCountries: null, excludedCitizenship: null,
    countryMatch: 'ALL_LISTED', minEducationLevel: null, maxEducationLevel: null, requiredFields: null, gpaRequirement: null,
    minAge: null, maxAge: null, minExperience: null, requiredSkills: null, otherRequirements: null, applicationRequirements: null,
    officialUrl: null, applicationUrl: 'https://example.org', openingDate: null, closingDate: null, timeZone: null,
    applicationCycle: 'UNKNOWN', eligibilityNotes: null, verificationStatus: 'UNVERIFIED', lastVerifiedAt: null, sourceUrl: null,
    sourceOrg: null, sourceCheckedAt: null, sourceNotes: null, isInPerson: true, status: 'ACTIVE', isFullyFunded: false,
    isRemote: false, isFeatured: false, viewCount: 0, createdAt: new Date('2026-01-01'), updatedAt: new Date('2026-01-01'),
    ...o,
  }
}

describe('parseSearchParams', () => {
  it('keeps valid values and silently drops invalid ones', () => {
    const p = parseSearchParams({
      country: 'ng', citizenship: 'XX', age: '200', experience: '3', sort: 'bogus', fullyFunded: 'true',
      closesWithin: '30', educationLevel: 'PHD', category: 'DROP TABLE', page: '2',
    })
    expect(p).toEqual({ country: 'NG', experience: 3, fullyFunded: true, closesWithin: 30, educationLevel: 'PHD', page: 2 })
  })

  it('never throws on arbitrary input', () => {
    fc.assert(fc.property(fc.dictionary(fc.string(), fc.oneof(fc.string(), fc.array(fc.string()))), (raw) => {
      expect(() => parseSearchParams(raw)).not.toThrow()
    }))
  })
})

describe('scalarWhere', () => {
  const now = new Date('2026-12-02T00:00:00Z')
  it('is empty with no filters', () => expect(scalarWhere({}, now)).toEqual({}))
  it('bounds the deadline window from now', () => {
    const w = scalarWhere({ closesWithin: 7 }, now) as { AND: { closingDate: { gte: Date; lte: Date } }[] }
    expect(w.AND[0].closingDate.gte).toEqual(now)
    expect(w.AND[0].closingDate.lte).toEqual(new Date('2026-12-09T00:00:00Z'))
  })
  it('treats missing age bounds as no restriction', () => {
    expect(JSON.stringify(scalarWhere({ age: 30 }, now))).toContain('"minAge":null')
  })
})

describe('country filter semantics (spec 04 R2.1)', () => {
  const open = opp({ eligibleCountries: ['ALL'] })
  const listed = opp({ eligibleCountries: ['KE', 'NG'] })
  const unlisted = opp({ eligibleCountries: ['BR'] })
  const excluded = opp({ eligibleCountries: ['ALL'], excludedCountries: ['NG'] })
  const unstated = opp({ eligibleCountries: null })
  const all = [open, listed, unlisted, excluded, unstated]

  it('includes ALL and listed, excludes unlisted and excluded, hides unstated by default', () => {
    expect(listFilter(all, { country: 'NG' })).toEqual([open, listed])
  })
  it('shows unstated only when the user opts in', () => {
    expect(listFilter(all, { country: 'NG', includeUnstated: true })).toEqual([open, listed, unstated])
  })
  it('keeps a citizenship-exclusion listing for a residence-only search, drops it when citizenship matches', () => {
    const gates = opp({ eligibleCountries: ['ALL'], excludedCitizenship: ['GB'] })
    expect(listFilter([gates], { country: 'NG' })).toEqual([gates])
    expect(listFilter([gates], { country: 'NG', citizenship: 'GB' })).toEqual([])
  })
})

describe('educationMatches', () => {
  const masters = { minEducationLevel: 'UNDERGRADUATE' as const, maxEducationLevel: 'PHD' as const }
  it('respects bounds', () => {
    expect(educationMatches(masters, 'SECONDARY')).toBe(false)
    expect(educationMatches(masters, 'POSTGRADUATE')).toBe(true)
    expect(educationMatches(masters, 'POSTDOC')).toBe(false)
  })
  it('does not compare off-scale levels to a bound, but matches unbounded records', () => {
    expect(educationMatches(masters, 'PROFESSIONAL')).toBe(false)
    expect(educationMatches({ minEducationLevel: null, maxEducationLevel: null }, 'PROFESSIONAL')).toBe(true)
  })
})

describe('fieldMatches', () => {
  it('matches whole words, not substrings', () => {
    expect(fieldMatches({ requiredFields: ['public health'] }, 'health')).toBe(true)
    expect(fieldMatches({ requiredFields: ['art'] }, 'smart cities')).toBe(false)
  })
  it('treats no stated field as open to any field', () => {
    expect(fieldMatches({ requiredFields: null }, 'law')).toBe(true)
  })
})

describe('sortItems', () => {
  const soon = opp({ closingDate: new Date('2026-12-05') })
  const later = opp({ closingDate: new Date('2027-01-06') })
  const none = opp({ closingDate: null })

  it('deadline: soonest first, no deadline last', () => {
    expect(sortItems([none, later, soon], 'deadline')).toEqual([soon, later, none])
  })
  it('relevance: open rounds before unknown before closed', () => {
    const o = opp({ applicationCycle: 'OPEN' })
    const u = opp({ applicationCycle: 'UNKNOWN' })
    const c = opp({ applicationCycle: 'CLOSED' })
    expect(sortItems([c, u, o]).map((x) => x.applicationCycle)).toEqual(['OPEN', 'UNKNOWN', 'CLOSED'])
  })
  it('is a stable total order: same items in any order sort identically', () => {
    const items = [soon, later, none, opp(), opp({ applicationCycle: 'OPEN' })]
    fc.assert(fc.property(fc.shuffledSubarray(items, { minLength: items.length }), fc.constantFrom('relevance', 'deadline', 'newest') as fc.Arbitrary<'relevance'>, (shuffled, s) => {
      expect(sortItems(shuffled, s)).toEqual(sortItems(items, s))
    }))
  })
})

describe('paginate', () => {
  it('clamps out-of-range pages', () => {
    const r = paginate([1, 2, 3], 9, 2)
    expect(r).toEqual({ items: [3], total: 3, page: 2, totalPages: 2 })
  })
})
