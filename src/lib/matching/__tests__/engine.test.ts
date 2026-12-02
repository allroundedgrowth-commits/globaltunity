import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { calculateMatch, compareMatches, recommendable, UNKNOWN_CAP } from '../engine'
import { arbOpportunity, arbProfile, CLEARABLE, NOW } from './arbitraries'
import { makeOpportunity, makeProfile } from '@/test/fixtures'

const hard = (m: ReturnType<typeof calculateMatch>) => m.factors.filter((f) => f.tier === 'HARD')

// ── The nine invariants from .kiro/specs/07-matching-engine/design.md ─────────
describe('matching invariants', () => {
  it('1. any hard FAIL gives NOT_ELIGIBLE with score 0', () => {
    fc.assert(fc.property(arbOpportunity, arbProfile, (o, p) => {
      const m = calculateMatch(o, p, NOW)
      if (hard(m).some((f) => f.verdict === 'FAIL')) {
        expect(m.category).toBe('NOT_ELIGIBLE')
        expect(m.score).toBe(0)
      }
    }))
  })

  it('2. hard UNKNOWN (no FAIL) never gives ELIGIBLE or STRONG_MATCH, and caps the score', () => {
    fc.assert(fc.property(arbOpportunity, arbProfile, (o, p) => {
      const m = calculateMatch(o, p, NOW)
      const h = hard(m)
      if (!h.some((f) => f.verdict === 'FAIL') && h.some((f) => f.verdict === 'UNKNOWN')) {
        expect(m.category).toBe('ELIGIBILITY_UNKNOWN')
        expect(m.score).toBeLessThanOrEqual(UNKNOWN_CAP)
      }
    }))
  })

  it('3. score is an integer in [0, 100]', () => {
    fc.assert(fc.property(arbOpportunity, arbProfile, (o, p) => {
      const { score } = calculateMatch(o, p, NOW)
      expect(Number.isInteger(score)).toBe(true)
      expect(score).toBeGreaterThanOrEqual(0)
      expect(score).toBeLessThanOrEqual(100)
    }))
  })

  it('4. deterministic for the same inputs and time', () => {
    fc.assert(fc.property(arbOpportunity, arbProfile, (o, p) => {
      expect(calculateMatch(o, p, NOW)).toEqual(calculateMatch(o, p, NOW))
    }))
  })

  it('5. an excluded country always makes the user NOT_ELIGIBLE, even with ALL', () => {
    fc.assert(fc.property(arbOpportunity, arbProfile, fc.constantFrom('NG', 'IN', 'GB'), (o, p, c) => {
      const m = calculateMatch({ ...o, eligibleCountries: ['ALL'], excludedCountries: [c] }, { ...p, countryOfResidence: c }, NOW)
      expect(m.category).toBe('NOT_ELIGIBLE')
    }))
  })

  it('6. clearing a profile field never turns a hard FAIL or UNKNOWN into PASS', () => {
    fc.assert(fc.property(arbOpportunity, arbProfile, fc.constantFrom(...CLEARABLE), (o, p, field) => {
      const before = hard(calculateMatch(o, p, NOW))
      const after = hard(calculateMatch(o, { ...p, [field]: null }, NOW))
      after.forEach((f, i) => {
        if (before[i].verdict === 'FAIL' || before[i].verdict === 'UNKNOWN') expect(f.verdict).not.toBe('PASS')
        // Whether a requirement is stated depends only on the opportunity.
        expect(f.verdict === 'NOT_STATED').toBe(before[i].verdict === 'NOT_STATED')
      })
    }))
  })

  it('neutral alignment never produces STRONG_MATCH', () => {
    fc.assert(fc.property(arbOpportunity, arbProfile, (o, p) => {
      const m = calculateMatch(o, p, NOW)
      if (m.neutralAlignment) expect(m.category).not.toBe('STRONG_MATCH')
    }))
  })

  it('7. adding a preference that aligns never lowers the score', () => {
    fc.assert(fc.property(arbOpportunity, arbProfile, (o, p) => {
      const before = calculateMatch(o, p, NOW).score
      const withCategory = calculateMatch(o, { ...p, preferredCategories: [...new Set([...p.preferredCategories, o.category.slug])] }, NOW).score
      expect(withCategory).toBeGreaterThanOrEqual(before)
      if (o.isRemote) expect(calculateMatch(o, { ...p, wantRemote: true }, NOW).score).toBeGreaterThanOrEqual(before)
    }))
  })

  it('8. a past closing date always gives NOT_ELIGIBLE', () => {
    fc.assert(fc.property(arbOpportunity, arbProfile, (o, p) => {
      expect(calculateMatch({ ...o, closingDate: new Date('2026-11-01') }, p, NOW).category).toBe('NOT_ELIGIBLE')
    }))
  })

  it('9. every non-PASS hard requirement is explained to the user', () => {
    fc.assert(fc.property(arbOpportunity, arbProfile, (o, p) => {
      const m = calculateMatch(o, p, NOW)
      for (const f of hard(m).filter((f) => f.verdict === 'FAIL' || f.verdict === 'UNKNOWN')) {
        expect([...m.needsConfirmation, ...m.whyNotQualify]).toContain(f.message)
      }
    }))
  })
})

// ── Example cases from real seed records and users in different regions ───────
describe('examples', () => {
  const leadersAfrica = makeOpportunity({
    eligibleCountries: ['KE', 'NG', 'GH'], eligibleCitizenship: ['KE', 'NG', 'GH'], countryMatch: 'ANY_LISTED',
    minAge: 24, maxAge: 45, closingDate: new Date('2026-12-04T18:00:00Z'), applicationCycle: 'OPEN', isRemote: true, isInPerson: false,
    category: { id: 'l', slug: 'leadership-programmes', name: 'Leadership', icon: null, color: null },
  })

  it('Kenyan living in Germany, age known, remote preference: eligible with reasons', () => {
    const m = calculateMatch(leadersAfrica, makeProfile({ countryOfResidence: 'DE', countryOfCitizenship: 'KE', dateOfBirth: new Date('1995-05-01'), wantRemote: true }), NOW)
    expect(m.category).toBe('STRONG_MATCH')
    expect(m.whyMatch.join(' ')).toMatch(/Kenya citizenship/)
    expect(m.whyMatch).toContain('Remote, as you prefer')
  })

  it('same person without a date of birth: eligibility unknown, told what to add', () => {
    const m = calculateMatch(leadersAfrica, makeProfile({ countryOfResidence: 'DE', countryOfCitizenship: 'KE' }), NOW)
    expect(m.category).toBe('ELIGIBILITY_UNKNOWN')
    expect(m.needsConfirmation.join(' ')).toMatch(/date of birth/)
  })

  it('Indian applicant aged 50: not eligible, with the age reason', () => {
    const m = calculateMatch(leadersAfrica, makeProfile({ countryOfResidence: 'NG', dateOfBirth: new Date('1976-01-01') }), NOW)
    expect(m).toMatchObject({ category: 'NOT_ELIGIBLE', score: 0 })
    expect(m.whyNotQualify.join(' ')).toMatch(/Age limit is 24 to 45/)
  })

  it('stated requirement failing gives POTENTIAL_MATCH, not NOT_ELIGIBLE', () => {
    const o = makeOpportunity({ eligibleCountries: ['ALL'], minExperience: 5 })
    const m = calculateMatch(o, makeProfile({ countryOfResidence: 'PH', yearsOfExperience: 2 }), NOW)
    expect(m.category).toBe('POTENTIAL_MATCH')
    expect(m.whyNotQualify.join(' ')).toMatch(/5\+ years/)
  })

  it('closed round: still assessed, flagged, and not recommended', () => {
    const o = makeOpportunity({ eligibleCountries: ['ALL'], applicationCycle: 'CLOSED' })
    const m = calculateMatch(o, makeProfile({ countryOfResidence: 'BR' }), NOW)
    expect(m.category).not.toBe('NOT_ELIGIBLE')
    expect(m.needsConfirmation.join(' ')).toMatch(/closed for this round/)
    expect(recommendable(m, o, NOW)).toBe(false)
  })

  it('with no evaluable preferences the score is the neutral midpoint and says so', () => {
    const m = calculateMatch(makeOpportunity({ eligibleCountries: ['ALL'] }), makeProfile({ countryOfResidence: 'NP' }), NOW)
    expect(m).toMatchObject({ category: 'ELIGIBLE', score: 70, neutralAlignment: true })
    expect(m.needsConfirmation.join(' ')).toMatch(/Add your preferences/)
    // With preferences set but a listing that states nothing, do not ask the user for more.
    const m2 = calculateMatch(makeOpportunity({ eligibleCountries: ['ALL'], fundingType: 'UNKNOWN' }), makeProfile({ countryOfResidence: 'NP', fieldOfStudy: 'Law', wantFullyFunded: true }), NOW)
    expect(m2.needsConfirmation.join(' ')).toMatch(/states no field, skills or experience/)
  })

  it('relevance order puts strong matches first, then by score and deadline', () => {
    const mk = (category: 'STRONG_MATCH' | 'ELIGIBLE', score: number, id: string) => ({ id, closingDate: null, match: { category, score } as never })
    const sorted = [mk('ELIGIBLE', 90, 'a'), mk('STRONG_MATCH', 75, 'b'), mk('STRONG_MATCH', 95, 'c')].sort(compareMatches)
    expect(sorted.map((x) => x.id)).toEqual(['c', 'b', 'a'])
  })
})
