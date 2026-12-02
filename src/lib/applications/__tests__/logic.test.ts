import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { needsAttention, progress, seedChecklist, statusSideEffects, STATUSES } from '../logic'
import { makeOpportunity } from '@/test/fixtures'
import type { ApplicationWithOpportunity } from '@/types'

const NOW = new Date('2026-12-02T12:00:00Z')
const app = (o: Partial<ApplicationWithOpportunity> = {}): ApplicationWithOpportunity => ({
  id: 'a', userId: 'u', opportunityId: 'o', status: 'PREPARING', startedAt: NOW, submittedAt: null, decisionAt: null,
  deadline: null, notes: null, checklist: [], updatedAt: NOW, opportunity: makeOpportunity(), ...o,
})

describe('seedChecklist', () => {
  it('splits stated requirements without rewording them', () => {
    const c = seedChecklist("Bachelor's degree, two references; CV and personal statement")
    expect(c.filter((i) => i.source === 'listing').map((i) => i.label)).toEqual(["Bachelor's degree", 'Two references', 'CV and personal statement'])
    expect(c.at(-1)!.label).toBe('Submit on the official site')
  })
  it('keeps short items such as CV', () => {
    expect(seedChecklist('CV, two references')[0].label).toBe('CV')
  })
  it('does not split inside parentheses', () => {
    expect(seedChecklist('Test scores (IELTS, TOEFL), CV')[0].label).toBe('Test scores (IELTS, TOEFL)')
  })
  it('invents nothing when the listing states nothing', () => {
    expect(seedChecklist(null).map((i) => i.label)).toEqual(['Read the requirements on the official site', 'Submit on the official site'])
  })
})

describe('progress', () => {
  it('is the share of done items', () => {
    expect(progress([])).toBe(0)
    expect(progress([{ id: '1', label: 'a', done: true, source: 'user' }, { id: '2', label: 'b', done: false, source: 'user' }])).toBe(50)
  })
})

describe('needsAttention', () => {
  it('flags pre-submission applications due soon or overdue, using the user deadline first', () => {
    expect(needsAttention(app({ opportunity: makeOpportunity({ closingDate: new Date('2026-12-05T00:00:00Z') }) }), NOW)).toMatch(/Due in 3 days/)
    expect(needsAttention(app({ deadline: new Date('2026-11-30') }), NOW)).toMatch(/Deadline passed/)
    expect(needsAttention(app({ deadline: new Date('2027-02-01') }), NOW)).toBeNull()
    expect(needsAttention(app({ status: 'APPLIED', deadline: new Date('2026-12-03') }), NOW)).toBeNull()
    expect(needsAttention(app(), NOW)).toBeNull()
  })
})

describe('statusSideEffects', () => {
  it('records submission and decision dates and clears them when moved back', () => {
    expect(statusSideEffects({ status: 'PREPARING', submittedAt: null, decisionAt: null }, 'APPLIED', NOW)).toEqual({ submittedAt: NOW })
    expect(statusSideEffects({ status: 'APPLIED', submittedAt: NOW, decisionAt: null }, 'ACCEPTED', NOW)).toEqual({ decisionAt: NOW })
    expect(statusSideEffects({ status: 'ACCEPTED', submittedAt: NOW, decisionAt: NOW }, 'PREPARING', NOW)).toEqual({ submittedAt: null, decisionAt: null })
  })
  it('never leaves a decision date without a submission date', () => {
    const st = fc.constantFrom(...STATUSES)
    fc.assert(fc.property(fc.array(st, { minLength: 1, maxLength: 8 }), (path) => {
      let s = { status: 'SAVED' as (typeof STATUSES)[number], submittedAt: null as Date | null, decisionAt: null as Date | null }
      for (const next of path) s = { ...s, ...statusSideEffects(s, next, NOW), status: next }
      if (s.decisionAt) expect(s.submittedAt).not.toBeNull()
    }))
  })
})
