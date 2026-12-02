import { describe, it, expect, afterEach } from 'vitest'
import { askAssistant } from '../assistant'
import { profileSubset, opportunityBlock } from '../context'
import { fallbackAnswer, intentOf } from '../fallback'
import { setProviderForTests, type ChatMessage } from '../provider'
import { calculateMatch } from '@/lib/matching/engine'
import { makeOpportunity, makeProfile } from '@/test/fixtures'

const NOW = new Date('2026-12-02T12:00:00Z')
const opp = makeOpportunity({
  title: 'Example Fellowship', eligibleCountries: ['ALL'], excludedCitizenship: ['GB'], minAge: 24, maxAge: 45,
  applicationRequirements: 'CV and two references', fundingType: 'STIPEND', fundingAmount: 1400, fundingCurrency: 'EUR',
})
const profile = makeProfile({
  countryOfResidence: 'NG', countryOfCitizenship: 'NG', dateOfBirth: new Date('1996-07-15'),
  previousAchievements: 'PRIVATE ACHIEVEMENT TEXT',
})

afterEach(() => setProviderForTests(undefined))

describe('privacy', () => {
  it('the profile sent to the model has no date of birth, name, email or achievements', () => {
    const s = JSON.stringify(profileSubset(profile, NOW))
    expect(s).not.toContain('1996')
    expect(s).not.toContain('PRIVATE ACHIEVEMENT')
    expect(profileSubset(profile, NOW).ageBand).toBe('30-34')
  })

  it('the full prompt never contains the date of birth', async () => {
    let seen: ChatMessage[] = []
    setProviderForTests({ complete: async (m) => { seen = m; return 'FROM THE RECORD:\nx\nSUGGESTIONS:\ny' } })
    await askAssistant({ question: 'Am I eligible?', history: [], opportunity: opp, match: calculateMatch(opp, profile, NOW), profile, now: NOW })
    const all = seen.map((m) => m.content).join('\n')
    expect(all).not.toMatch(/1996|PRIVATE ACHIEVEMENT/)
    expect(all).toContain('Category: ELIGIBLE')
  })
})

describe('provider handling', () => {
  it('splits a well-formed reply into labelled parts', async () => {
    setProviderForTests({ complete: async () => 'FROM THE RECORD:\nYou are eligible.\nSUGGESTIONS:\nStart early.' })
    const a = await askAssistant({ question: 'q', history: [], opportunity: opp, match: null, profile: null, now: NOW })
    expect(a).toEqual({ official: 'You are eligible.', suggestions: 'Start early.', source: 'ai' })
  })

  it('falls back when the provider fails or ignores the format', async () => {
    setProviderForTests({ complete: async () => { throw new Error('boom') } })
    expect((await askAssistant({ question: 'What do I submit?', history: [], opportunity: opp, match: null, profile: null, now: NOW })).source).toBe('fallback')
    setProviderForTests({ complete: async () => 'Sure, you will definitely get in!' })
    const a = await askAssistant({ question: 'What do I submit?', history: [], opportunity: opp, match: null, profile: null, now: NOW })
    expect(a).toEqual({ official: 'What to submit: CV and two references', suggestions: '', source: 'fallback' })
  })

  it('without a provider the fallback answers', async () => {
    setProviderForTests(null)
    expect((await askAssistant({ question: 'funding?', history: [], opportunity: opp, match: null, profile: null, now: NOW })).official).toMatch(/Stipend, 1400 EUR/)
  })
})

describe('fallback answers quote stored data only', () => {
  it('routes questions to intents', () => {
    expect(intentOf('Am I eligible for this?')).toBe('eligibility')
    expect(intentOf('Which countries can apply')).toBe('countries')
    expect(intentOf('When does it close?')).toBe('deadline')
  })
  it('eligibility answer repeats the engine result', () => {
    const m = calculateMatch(opp, profile, NOW)
    expect(fallbackAnswer('Am I eligible?', opp, m)).toMatch(/^Assessment: Eligible/)
  })
  it('says when something is not stated instead of guessing', () => {
    expect(fallbackAnswer('When is the deadline?', opp, null)).toMatch(/No closing date is stated/)
    expect(fallbackAnswer('Which countries?', opp, null)).toMatch(/United Kingdom citizens/)
  })
  it('the record block marks missing fields', () => {
    expect(opportunityBlock(opp)).toContain('Minimum grade: Not stated')
  })
})
