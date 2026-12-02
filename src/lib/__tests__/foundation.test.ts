import { describe, it, expect } from 'vitest'
import { parseEnv } from '../env'
import { redact } from '../logger'
import { entitlementsFor } from '../entitlements'
import { convert, formatMoney, type CurrencyRateProvider } from '../money'
import { clientAddress, rateLimit } from '../rate-limit'

const good = { DATABASE_URL: 'file:./x.db', AUTH_SECRET: 'x'.repeat(32) }

describe('env', () => {
  it('accepts a valid config and applies defaults', () => {
    expect(parseEnv(good)).toMatchObject({ NODE_ENV: 'development', AI_MODEL: 'gpt-4o-mini', RATE_LIMIT_SCALE: 1 })
  })
  it('fails with a readable message', () => {
    expect(() => parseEnv({ DATABASE_URL: '' })).toThrow(/DATABASE_URL is required[\s\S]*AUTH_SECRET/)
  })
  it('refuses the test-only knob off localhost, and http URLs in production', () => {
    expect(() => parseEnv({ ...good, RATE_LIMIT_SCALE: '100', NEXT_PUBLIC_APP_URL: 'https://g.example' })).toThrow(/local tests only/)
    expect(parseEnv({ ...good, NODE_ENV: 'production', RATE_LIMIT_SCALE: '100', NEXT_PUBLIC_APP_URL: 'http://localhost:3100' }).RATE_LIMIT_SCALE).toBe(100)
    expect(() => parseEnv({ ...good, NODE_ENV: 'production', NEXT_PUBLIC_APP_URL: 'http://g.example' })).toThrow(/https/)
  })
})

describe('logger redaction', () => {
  it('removes secrets and personal fields at any depth', () => {
    expect(redact({ user: { email: 'a@b.c', password: 'p', profile: { dateOfBirth: '1990' } }, ok: 1, authorization: 'Bearer x' }))
      .toEqual({ user: { email: '[redacted]', password: '[redacted]', profile: { dateOfBirth: '[redacted]' } }, ok: 1, authorization: '[redacted]' })
  })
  it('keeps only name and message from errors', () => {
    expect(redact(new Error('boom'))).toEqual({ name: 'Error', message: 'boom' })
  })
})

describe('entitlements', () => {
  it('maps plans and defaults unknown plans to FREE', () => {
    expect(entitlementsFor('FREE').savedLimit).toBe(25)
    expect(entitlementsFor('PRO').savedLimit).toBeGreaterThan(25)
    expect(entitlementsFor('nonsense')).toEqual(entitlementsFor('FREE'))
    expect(entitlementsFor(null)).toEqual(entitlementsFor('FREE'))
  })
})

describe('money', () => {
  it('never converts without a rate', async () => {
    expect(await convert(1400, 'EUR', 'INR')).toEqual({ amount: 1400, currency: 'EUR', approximate: false })
  })
  it('marks converted amounts as approximate', async () => {
    const p: CurrencyRateProvider = { getRate: async () => 2 }
    expect(await convert(10, 'EUR', 'USD', p)).toEqual({ amount: 20, currency: 'USD', approximate: true })
  })
  it('formats with the locale', () => {
    expect(formatMoney(1400, 'EUR', 'de-DE')).toMatch(/1\.400\s?€/)
  })
})

describe('rateLimit', () => {
  it('allows up to the limit within the window, then resets', () => {
    const k = `t-${Math.random()}`
    expect([1, 2, 3].map(() => rateLimit(k, 2, 1000, 0).ok)).toEqual([true, true, false])
    expect(rateLimit(k, 2, 1000, 1001).ok).toBe(true)
  })
})

describe('clientAddress', () => {
  it('ignores forwarded headers unless a trusted proxy is configured', () => {
    const h = new Headers({ 'x-forwarded-for': '6.6.6.6' })
    process.env.TRUST_PROXY = 'false'
    expect(clientAddress(h)).toBe('shared')
  })
})
