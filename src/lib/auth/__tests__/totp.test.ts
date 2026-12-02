import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { base32Decode, base32Encode, codeAt, formatRecoveryCode, generateRecoveryCodes, generateSecret, hashRecoveryCode, otpauthUri, stepOf, verifyTotp } from '../totp'
import { openSecret, sealSecret } from '../secret-box'

// RFC 6238 appendix B, SHA-1 key "12345678901234567890". Reference values are 8 digits;
// a 6-digit code is the last 6 digits.
const RFC_KEY = base32Encode(Buffer.from('12345678901234567890'))
const VECTORS: [number, string][] = [
  [59, '94287082'], [1111111109, '07081804'], [1111111111, '14050471'],
  [1234567890, '89005924'], [2000000000, '69279037'], [20000000000, '65353130'],
]

describe('TOTP (RFC 6238)', () => {
  it.each(VECTORS)('t=%i gives %s', (t, expected) => {
    expect(codeAt(RFC_KEY, stepOf(new Date(t * 1000)), 8)).toBe(expected)
    expect(codeAt(RFC_KEY, stepOf(new Date(t * 1000)))).toBe(expected.slice(2))
  })

  it('base32 round-trips any bytes', () => {
    fc.assert(fc.property(fc.uint8Array({ maxLength: 40 }), (b) => {
      expect(Buffer.from(base32Decode(base32Encode(Buffer.from(b))))).toEqual(Buffer.from(b))
    }))
  })

  it('accepts the current step and one step either side, nothing further', () => {
    const s = generateSecret()
    const now = new Date('2026-12-02T12:00:10Z')
    const step = stepOf(now)
    for (const d of [-1, 0, 1]) expect(verifyTotp(s, codeAt(s, step + d), now, null)).toBe(step + d)
    for (const d of [-3, -2, 2, 3]) {
      const c = codeAt(s, step + d)
      // A far step can only pass by coincidence of the 6 digits; skip that rare case.
      if ([-1, 0, 1].every((n) => codeAt(s, step + n) !== c)) expect(verifyTotp(s, c, now, null)).toBeNull()
    }
  })

  it('rejects a replayed code and anything older', () => {
    const s = generateSecret()
    const now = new Date('2026-12-02T12:00:10Z')
    const step = stepOf(now)
    expect(verifyTotp(s, codeAt(s, step), now, step)).toBeNull()
    expect(verifyTotp(s, codeAt(s, step - 1), now, step)).toBeNull()
    expect(verifyTotp(s, codeAt(s, step + 1), now, step)).toBe(step + 1)
  })

  it('ignores spaces, rejects malformed input', () => {
    const s = generateSecret()
    const now = new Date()
    const c = codeAt(s, stepOf(now))
    expect(verifyTotp(s, `${c.slice(0, 3)} ${c.slice(3)}`, now, null)).not.toBeNull()
    for (const bad of ['', '12345', '1234567', 'abcdef']) expect(verifyTotp(s, bad, now, null)).toBeNull()
  })

  it('builds an otpauth URI apps can import', () => {
    const u = new URL(otpauthUri('JBSWY3DPEHPK3PXP', 'amina@example.org'))
    expect(u.protocol).toBe('otpauth:')
    expect(u.searchParams.get('secret')).toBe('JBSWY3DPEHPK3PXP')
    expect(u.searchParams.get('issuer')).toBe('Globetunity')
    expect(u.host).toBe('totp')
    expect(decodeURIComponent(u.pathname)).toBe('/Globetunity:amina@example.org')
  })
})

describe('recovery codes', () => {
  it('are 10 distinct, readable, and hashed independently of formatting', () => {
    const codes = generateRecoveryCodes()
    expect(new Set(codes).size).toBe(10)
    for (const c of codes) expect(c).toMatch(/^[a-z0-9]{4}-[a-z0-9]{4}$/)
    expect(hashRecoveryCode(codes[0])).toBe(hashRecoveryCode(codes[0].toUpperCase().replace('-', ' ')))
    expect(formatRecoveryCode(' AbCd EfGh ')).toBe('abcd-efgh')
  })
})

describe('secret box', () => {
  it('round-trips and never stores the plain secret', () => {
    const sealed = sealSecret('JBSWY3DPEHPK3PXP', 'test-key-'.padEnd(40, 'x'))
    expect(sealed).not.toContain('JBSWY3DPEHPK3PXP')
    expect(openSecret(sealed, 'test-key-'.padEnd(40, 'x'))).toBe('JBSWY3DPEHPK3PXP')
  })
  it('fails with the wrong key or tampered data', () => {
    const sealed = sealSecret('S', 'k'.repeat(40))
    expect(() => openSecret(sealed, 'j'.repeat(40))).toThrow()
    const parts = sealed.split('.')
    parts[2] = Buffer.from('tampered').toString('base64url')
    expect(() => openSecret(parts.join('.'), 'k'.repeat(40))).toThrow()
  })
})
