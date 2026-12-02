import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { evaluateCountry, type CountryRules } from '../country'

const rules = (r: Partial<CountryRules>): CountryRules => ({
  eligibleCountries: null, eligibleCitizenship: null, excludedCountries: null, excludedCitizenship: null,
  countryMatch: 'ALL_LISTED', ...r,
})

describe('evaluateCountry', () => {
  it('treats ["ALL"] as open and null as not stated', () => {
    expect(evaluateCountry(rules({ eligibleCountries: ['ALL'] }), { residence: 'NP' }).verdict).toBe('PASS')
    expect(evaluateCountry(rules({ eligibleCountries: null }), { residence: 'NP' }).verdict).toBe('UNKNOWN')
  })

  it('passes and fails on listed residence', () => {
    const r = rules({ eligibleCountries: ['KE', 'GH'] })
    expect(evaluateCountry(r, { residence: 'ke' }).verdict).toBe('PASS')
    expect(evaluateCountry(r, { residence: 'BR' }).verdict).toBe('FAIL')
    expect(evaluateCountry(r, {}).verdict).toBe('UNKNOWN')
  })

  it('excludes by citizenship without excluding residents (Gates Cambridge case)', () => {
    const gates = rules({ eligibleCountries: ['ALL'], excludedCitizenship: ['GB'] })
    expect(evaluateCountry(gates, { residence: 'GB', citizenship: 'NG' }).verdict).toBe('PASS')
    expect(evaluateCountry(gates, { residence: 'FR', citizenship: 'GB' }).verdict).toBe('FAIL')
    // Citizenship not given: the UK exclusion cannot be ruled out.
    expect(evaluateCountry(gates, { residence: 'FR' }).verdict).toBe('UNKNOWN')
  })

  it('regression: unknown residence with a residence exclusion is not a pass (fast-check counterexample)', () => {
    const r = rules({ eligibleCitizenship: ['ALL'], excludedCountries: ['FR'], countryMatch: 'ANY_LISTED' })
    expect(evaluateCountry(r, { residence: 'FR' }).verdict).toBe('FAIL')
    expect(evaluateCountry(r, {}).verdict).toBe('UNKNOWN')
  })

  it('accepts residence OR citizenship when countryMatch is ANY_LISTED (Leaders Africa case)', () => {
    const africa = rules({ eligibleCountries: ['KE', 'NG'], eligibleCitizenship: ['KE', 'NG'], countryMatch: 'ANY_LISTED' })
    expect(evaluateCountry(africa, { residence: 'DE', citizenship: 'KE' }).verdict).toBe('PASS')
    expect(evaluateCountry(africa, { residence: 'NG', citizenship: 'US' }).verdict).toBe('PASS')
    expect(evaluateCountry(africa, { residence: 'DE', citizenship: 'US' }).verdict).toBe('FAIL')
    // Residence fails but citizenship is unknown: cannot say FAIL yet.
    expect(evaluateCountry(africa, { residence: 'DE' }).verdict).toBe('UNKNOWN')
  })

  it('requires both lists when countryMatch is ALL_LISTED', () => {
    const r = rules({ eligibleCountries: ['IN'], eligibleCitizenship: ['IN'] })
    expect(evaluateCountry(r, { residence: 'IN', citizenship: 'IN' }).verdict).toBe('PASS')
    expect(evaluateCountry(r, { residence: 'IN', citizenship: 'PK' }).verdict).toBe('FAIL')
    expect(evaluateCountry(r, { residence: 'IN' }).verdict).toBe('UNKNOWN')
  })
})

// ── Properties (spec 06 R1-R2, spec 07 invariants 5 and 6) ─────────────────────
const code = fc.constantFrom('NG', 'IN', 'BR', 'GB', 'US', 'KZ', 'PH', 'EG', 'FR', 'NP')
const list = fc.option(fc.oneof(fc.constant(['ALL'] as string[]), fc.uniqueArray(code as fc.Arbitrary<string>, { minLength: 1, maxLength: 5 })), { nil: null })
const arbRules = fc.record({
  eligibleCountries: list,
  eligibleCitizenship: list,
  excludedCountries: fc.option(fc.uniqueArray(code, { maxLength: 3 }), { nil: null }),
  excludedCitizenship: fc.option(fc.uniqueArray(code, { maxLength: 3 }), { nil: null }),
  countryMatch: fc.constantFrom('ALL_LISTED' as const, 'ANY_LISTED' as const),
})
const arbFacts = fc.record({ residence: fc.option(code, { nil: null }), citizenship: fc.option(code, { nil: null }) })
const rank = { FAIL: 0, UNKNOWN: 1, PASS: 2 } as const

describe('evaluateCountry properties', () => {
  it('an excluded residence or citizenship always fails, even with ALL', () => {
    fc.assert(fc.property(arbRules, code, code, (r, res, cit) => {
      const withEx = { ...r, excludedCountries: [res], eligibleCountries: ['ALL'] }
      expect(evaluateCountry(withEx, { residence: res, citizenship: cit }).verdict).toBe('FAIL')
      const withCitEx = { ...r, excludedCitizenship: [cit] }
      expect(evaluateCountry(withCitEx, { residence: res, citizenship: cit }).verdict).toBe('FAIL')
    }))
  })

  it('removing a fact never moves the verdict toward PASS', () => {
    fc.assert(fc.property(arbRules, arbFacts, (r, f) => {
      const full = evaluateCountry(r, f).verdict
      for (const drop of [{ ...f, residence: null }, { ...f, citizenship: null }]) {
        const less = evaluateCountry(r, drop).verdict
        // Less information can only turn PASS into UNKNOWN, or FAIL into UNKNOWN; never into PASS.
        if (full !== 'PASS') expect(less).not.toBe('PASS')
        expect(rank[less] <= rank[full] || less === 'UNKNOWN').toBe(true)
      }
    }))
  })

  it('with no facts at all, nothing passes unless every relevant list is ALL', () => {
    fc.assert(fc.property(arbRules, (r) => {
      const v = evaluateCountry(r, {}).verdict
      if (v === 'PASS') {
        const open = (l: string[] | null) => l?.includes('ALL')
        expect(open(r.eligibleCountries) || open(r.eligibleCitizenship)).toBe(true)
      }
    }))
  })

  it('is deterministic', () => {
    fc.assert(fc.property(arbRules, arbFacts, (r, f) => {
      expect(evaluateCountry(r, f)).toEqual(evaluateCountry(r, f))
    }))
  })
})
