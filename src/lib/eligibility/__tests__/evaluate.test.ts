import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { ageAt, availabilityOf, evaluateEligibility, termsMatch, type RequirementId } from '../evaluate'
import { makeOpportunity, makeProfile } from '@/test/fixtures'

const NOW = new Date('2026-12-02T12:00:00Z')
const get = (id: RequirementId, ...args: Parameters<typeof evaluateEligibility>) => evaluateEligibility(...args).find((x) => x.id === id)!

describe('availability', () => {
  it('fails only when the deadline passed or the listing is withdrawn', () => {
    expect(get('availability', makeOpportunity({ closingDate: new Date('2026-12-01') }), makeProfile(), NOW).verdict).toBe('FAIL')
    expect(get('availability', makeOpportunity({ status: 'ARCHIVED' }), makeProfile(), NOW).verdict).toBe('FAIL')
    expect(get('availability', makeOpportunity({ applicationCycle: 'CLOSED' }), makeProfile(), NOW).verdict).toBe('NOT_STATED')
  })
  it('reports round state separately', () => {
    expect(availabilityOf(makeOpportunity({ applicationCycle: 'CLOSED' }), NOW).state).toBe('CLOSED_ROUND')
    expect(availabilityOf(makeOpportunity({ openingDate: new Date('2027-01-01') }), NOW).state).toBe('NOT_YET_OPEN')
  })
})

describe('education', () => {
  const o = makeOpportunity({ minEducationLevel: 'UNDERGRADUATE', maxEducationLevel: 'POSTGRADUATE' })
  it.each([
    [null, 'UNKNOWN'], ['SECONDARY', 'FAIL'], ['UNDERGRADUATE', 'PASS'], ['POSTGRADUATE', 'PASS'], ['PHD', 'FAIL'],
    ['PROFESSIONAL', 'UNKNOWN'], ['OTHER', 'UNKNOWN'],
  ] as const)('%s -> %s', (level, verdict) => {
    expect(get('education', o, makeProfile({ educationLevel: level }), NOW).verdict).toBe(verdict)
  })
  it('is NOT_STATED without bounds, even for off-scale levels', () => {
    expect(get('education', makeOpportunity(), makeProfile({ educationLevel: 'PROFESSIONAL' }), NOW).verdict).toBe('NOT_STATED')
  })
})

describe('age', () => {
  const o = makeOpportunity({ minAge: 24, maxAge: 45, closingDate: new Date('2026-12-04T18:00:00Z') })
  it('is unknown without a date of birth', () => {
    expect(get('age', o, makeProfile(), NOW).verdict).toBe('UNKNOWN')
  })
  it('is computed at the closing date, to the day', () => {
    // Turns 24 on 4 Dec 2026, the deadline day: eligible.
    expect(get('age', o, makeProfile({ dateOfBirth: new Date('2002-12-04') }), NOW).verdict).toBe('PASS')
    // Turns 24 one day after the deadline: too young.
    expect(get('age', o, makeProfile({ dateOfBirth: new Date('2002-12-05') }), NOW).verdict).toBe('FAIL')
    expect(get('age', o, makeProfile({ dateOfBirth: new Date('1980-01-01') }), NOW).verdict).toBe('FAIL')
  })
  it('ageAt handles birthdays exactly', () => {
    expect(ageAt(new Date('2000-02-29'), new Date('2026-02-28'))).toBe(25)
    expect(ageAt(new Date('2000-02-29'), new Date('2026-03-01'))).toBe(26)
  })
})

describe('grade', () => {
  const o = makeOpportunity({ gpaRequirement: 3.0, gpaScale: 4 })
  it('compares only on the same scale', () => {
    expect(get('gpa', o, makeProfile({ gpa: 3.5, gpaScale: 4 }), NOW).verdict).toBe('PASS')
    expect(get('gpa', o, makeProfile({ gpa: 2.5, gpaScale: 4 }), NOW).verdict).toBe('FAIL')
    expect(get('gpa', o, makeProfile({ gpa: 80, gpaScale: 100 }), NOW).verdict).toBe('UNKNOWN')
    expect(get('gpa', o, makeProfile(), NOW).verdict).toBe('UNKNOWN')
  })
})

describe('experience, skills, field', () => {
  it('experience', () => {
    const o = makeOpportunity({ minExperience: 5 })
    expect(get('experience', o, makeProfile({ yearsOfExperience: 5 }), NOW).verdict).toBe('PASS')
    expect(get('experience', o, makeProfile({ yearsOfExperience: 4 }), NOW).verdict).toBe('FAIL')
    expect(get('experience', o, makeProfile(), NOW).verdict).toBe('UNKNOWN')
  })
  it('skills report a ratio and the missing ones', () => {
    const res = get('skills', makeOpportunity({ requiredSkills: ['programming', 'open source'] }), makeProfile({ skills: ['Python programming'] }), NOW)
    expect(res).toMatchObject({ verdict: 'PASS', ratio: 0.5 })
    expect(res.message).toContain('missing: open source')
  })
  it('field uses whole words and research interests', () => {
    const o = makeOpportunity({ requiredFields: ['public health'] })
    expect(get('field', o, makeProfile({ researchInterests: ['health'] }), NOW).verdict).toBe('PASS')
    expect(get('field', makeOpportunity({ requiredFields: ['art'] }), makeProfile({ fieldOfStudy: 'Smart grids' }), NOW).verdict).toBe('FAIL')
  })
  it('termsMatch never matches empty strings', () => {
    expect(termsMatch('', 'x')).toBe(false)
    expect(termsMatch('  ', '  ')).toBe(false)
  })
})

describe('properties', () => {
  const level = fc.constantFrom('SECONDARY', 'UNDERGRADUATE', 'POSTGRADUATE', 'PHD', 'POSTDOC', 'PROFESSIONAL', 'OTHER') as fc.Arbitrary<'PHD'>
  it('a profile with nothing filled in never passes a stated requirement', () => {
    fc.assert(fc.property(fc.option(level, { nil: null }), fc.option(fc.integer({ min: 0, max: 80 }), { nil: null }),
      fc.option(fc.integer({ min: 0, max: 20 }), { nil: null }), (min, minAge, minExp) => {
        const o = makeOpportunity({ minEducationLevel: min, minAge, minExperience: minExp, gpaRequirement: 3, gpaScale: 4, requiredSkills: ['x'], requiredFields: ['y'], eligibleCountries: ['NG'] })
        for (const res of evaluateEligibility(o, makeProfile(), NOW)) {
          if (res.id !== 'availability') expect(res.verdict).not.toBe('PASS')
        }
      }))
  })
  it('requirements the provider does not state are NOT_STATED, never FAIL', () => {
    fc.assert(fc.property(fc.option(level, { nil: null }), fc.option(fc.date({ min: new Date('1940-01-01'), max: new Date('2012-01-01'), noInvalidDate: true }), { nil: null }), (lvl, dob) => {
      const res = evaluateEligibility(makeOpportunity({ eligibleCountries: ['ALL'] }), makeProfile({ educationLevel: lvl, dateOfBirth: dob }), NOW)
      for (const x of res) expect(x.verdict).not.toBe('FAIL')
    }))
  })
})
