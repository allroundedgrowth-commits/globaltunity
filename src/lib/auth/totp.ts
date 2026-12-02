// TOTP (RFC 6238) on HOTP (RFC 4226): SHA-1, 30-second steps, 6 digits. These are the
// defaults every authenticator app supports. Pure apart from the random source.

import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
export const STEP_SECONDS = 30
const DIGITS = 6
const WINDOW = 1 // accept one step either side for clock drift

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0, value = 0, out = ''
  for (const b of bytes) {
    value = (value << 8) | b
    bits += 8
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31]
  return out
}

export function base32Decode(s: string): Uint8Array {
  const clean = s.replace(/[\s=]/g, '').toUpperCase()
  let bits = 0, value = 0
  const out: number[] = []
  for (const ch of clean) {
    const i = ALPHABET.indexOf(ch)
    if (i < 0) throw new Error('Invalid base32')
    value = (value << 5) | i
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return Uint8Array.from(out)
}

/** 160-bit secret, the RFC 4226 recommended length for SHA-1. */
export const generateSecret = () => base32Encode(randomBytes(20))

export const stepOf = (at: Date) => Math.floor(at.getTime() / 1000 / STEP_SECONDS)

export function codeAt(secret: string, step: number, digits = DIGITS): string {
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(step))
  const h = createHmac('sha1', Buffer.from(base32Decode(secret))).update(counter).digest()
  const off = h[h.length - 1] & 0x0f
  const bin = ((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3]
  return String(bin % 10 ** digits).padStart(digits, '0')
}

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

/**
 * Returns the matched step, or null. `lastStep` is the step of the last accepted code;
 * that step and earlier ones are refused so a code cannot be replayed.
 */
export function verifyTotp(secret: string, input: string, now: Date, lastStep: number | null): number | null {
  const code = input.replace(/\s/g, '')
  if (!/^\d{6}$/.test(code)) return null
  const current = stepOf(now)
  for (let d = -WINDOW; d <= WINDOW; d++) {
    const step = current + d
    if (lastStep !== null && step <= lastStep) continue
    if (same(codeAt(secret, step), code)) return step
  }
  return null
}

export function otpauthUri(secret: string, account: string, issuer = 'Globetunity') {
  const label = encodeURIComponent(`${issuer}:${account}`)
  const q = new URLSearchParams({ secret, issuer, algorithm: 'SHA1', digits: String(DIGITS), period: String(STEP_SECONDS) })
  return `otpauth://totp/${label}?${q}`
}

// ── Recovery codes: 10 single-use codes like "k7qm-2x9d" ─────────────────────
const RC_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789' // no 0/o, 1/l/i

export function generateRecoveryCodes(n = 10): string[] {
  const codes = new Set<string>()
  while (codes.size < n) {
    const b = randomBytes(8)
    const s = [...b].map((x) => RC_ALPHABET[x % RC_ALPHABET.length]).join('')
    codes.add(`${s.slice(0, 4)}-${s.slice(4)}`)
  }
  return [...codes]
}

export const formatRecoveryCode = (s: string) => {
  const c = s.toLowerCase().replace(/[^a-z0-9]/g, '')
  return c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : c
}

export const hashRecoveryCode = (s: string) => createHash('sha256').update(`globetunity:rc:${formatRecoveryCode(s)}`).digest('hex')
