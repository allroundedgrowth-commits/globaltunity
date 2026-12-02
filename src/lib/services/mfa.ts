// Two-factor sign-in (spec 13 R3). Secrets are sealed with AUTH_SECRET; recovery codes
// are stored as hashes and removed when used.

import bcrypt from 'bcryptjs'
import QRCode from 'qrcode'
import prisma from '@/lib/db/client'
import { env } from '@/lib/env'
import { AppError } from '@/lib/errors'
import { openSecret, sealSecret } from '@/lib/auth/secret-box'
import { generateRecoveryCodes, generateSecret, hashRecoveryCode, otpauthUri, verifyTotp } from '@/lib/auth/totp'

const key = () => env().AUTH_SECRET
const parseHashes = (s: string | null): string[] => {
  try {
    const v = JSON.parse(s ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

export async function mfaStatus(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { totpEnabledAt: true, recoveryCodes: true } })
  return { enabled: !!u?.totpEnabledAt, enabledAt: u?.totpEnabledAt ?? null, recoveryCodesLeft: parseHashes(u?.recoveryCodes ?? null).length }
}

/** Starts enrolment: a new pending secret, never active until confirmed with a code. */
export async function beginEnrolment(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, totpEnabledAt: true } })
  if (!u) throw new AppError('NOT_FOUND', 'Account not found')
  if (u.totpEnabledAt) throw new AppError('CONFLICT', 'Two-factor sign-in is already on')
  const secret = generateSecret()
  await prisma.user.update({ where: { id: userId }, data: { totpPendingSecret: sealSecret(secret, key()) } })
  const uri = otpauthUri(secret, u.email)
  const svg = await QRCode.toString(uri, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' })
  return { secret, uri, qr: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}` }
}

/** Turns two-factor on if `code` matches the pending secret. Returns the recovery codes, shown once. */
export async function confirmEnrolment(userId: string, code: string, now = new Date()) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { totpPendingSecret: true, totpEnabledAt: true } })
  if (!u?.totpPendingSecret) throw new AppError('VALIDATION', 'Start setup again: no pending key found')
  if (u.totpEnabledAt) throw new AppError('CONFLICT', 'Two-factor sign-in is already on')
  const step = verifyTotp(openSecret(u.totpPendingSecret, key()), code, now, null)
  if (step === null) throw new AppError('VALIDATION', 'That code does not match. Check the time on your phone and try the newest code.')
  const codes = generateRecoveryCodes()
  // Conditional update: two confirms racing cannot both succeed.
  const r = await prisma.user.updateMany({
    where: { id: userId, totpEnabledAt: null, totpPendingSecret: u.totpPendingSecret },
    data: {
      totpSecret: u.totpPendingSecret, totpPendingSecret: null, totpEnabledAt: now, totpLastStep: step,
      recoveryCodes: JSON.stringify(codes.map(hashRecoveryCode)),
    },
  })
  if (r.count !== 1) throw new AppError('CONFLICT', 'Setup changed while confirming. Start again.')
  await prisma.auditLog.create({ data: { actorId: userId, action: 'MFA_ENABLED', entity: 'User', entityId: userId } })
  return codes
}

export type SecondFactor = { ok: true; method: 'totp' | 'recovery' } | { ok: false }

/**
 * Checks a TOTP code or recovery code at sign-in and records its use, so neither
 * can be used twice. Updates are conditional on the stored state the check was made against.
 */
export async function consumeSecondFactor(userId: string, input: string, now = new Date()): Promise<SecondFactor> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { totpSecret: true, totpLastStep: true, recoveryCodes: true } })
  if (!u?.totpSecret) return { ok: false }

  const step = verifyTotp(openSecret(u.totpSecret, key()), input, now, u.totpLastStep)
  if (step !== null) {
    const r = await prisma.user.updateMany({
      where: { id: userId, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
      data: { totpLastStep: step },
    })
    return r.count === 1 ? { ok: true, method: 'totp' } : { ok: false }
  }

  const hashes = parseHashes(u.recoveryCodes)
  const h = hashRecoveryCode(input)
  if (!hashes.includes(h)) return { ok: false }
  const r = await prisma.user.updateMany({
    where: { id: userId, recoveryCodes: u.recoveryCodes },
    data: { recoveryCodes: JSON.stringify(hashes.filter((x) => x !== h)) },
  })
  if (r.count !== 1) return { ok: false }
  await prisma.auditLog.create({ data: { actorId: userId, action: 'MFA_RECOVERY_CODE_USED', entity: 'User', entityId: userId, diff: JSON.stringify({ left: hashes.length - 1 }) } })
  return { ok: true, method: 'recovery' }
}

export async function disableMfa(userId: string, password: string, code: string, now = new Date()) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { password: true, totpEnabledAt: true } })
  if (!u?.totpEnabledAt) throw new AppError('CONFLICT', 'Two-factor sign-in is not on')
  if (!u.password || !(await bcrypt.compare(password, u.password))) throw new AppError('VALIDATION', 'Password is incorrect')
  if (!(await consumeSecondFactor(userId, code, now)).ok) throw new AppError('VALIDATION', 'That code is not valid')
  await prisma.user.update({
    where: { id: userId },
    data: { totpSecret: null, totpPendingSecret: null, totpEnabledAt: null, totpLastStep: null, recoveryCodes: null },
  })
  await prisma.auditLog.create({ data: { actorId: userId, action: 'MFA_DISABLED', entity: 'User', entityId: userId } })
}

export async function regenerateRecoveryCodes(userId: string, code: string, now = new Date()) {
  const s = await mfaStatus(userId)
  if (!s.enabled) throw new AppError('CONFLICT', 'Two-factor sign-in is not on')
  if (!(await consumeSecondFactor(userId, code, now)).ok) throw new AppError('VALIDATION', 'That code is not valid')
  const codes = generateRecoveryCodes()
  await prisma.user.update({ where: { id: userId }, data: { recoveryCodes: JSON.stringify(codes.map(hashRecoveryCode)) } })
  await prisma.auditLog.create({ data: { actorId: userId, action: 'MFA_RECOVERY_CODES_RESET', entity: 'User', entityId: userId } })
  return codes
}
