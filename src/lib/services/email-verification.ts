// Email address verification. Tokens are random, stored only as SHA-256 hashes, valid 24 hours,
// and single use. Verification is not required to sign in; it is required for reminder emails.

import { createHash, randomBytes } from 'node:crypto'
import prisma from '@/lib/db/client'
import { env } from '@/lib/env'
import { logger } from '@/lib/logger'
import { getMailer, type Email } from '@/lib/email/mailer'

const TTL_MS = 24 * 60 * 60 * 1000
const hash = (t: string) => createHash('sha256').update(t).digest('hex')
const identifier = (userId: string) => `verify-email:${userId}`

export function verificationEmail(to: string, link: string): Email {
  return {
    to,
    subject: 'Confirm your email for Globetunity',
    text: [
      'Confirm this email address to get deadline reminders from Globetunity.',
      '',
      'Open this link within 24 hours and choose "Confirm my email":',
      link,
      '',
      'If you did not create a Globetunity account, ignore this email.',
    ].join('\n'),
  }
}

/** Sends a new link (older links stop working). Returns false when no mailer is configured or sending failed. */
export async function sendVerificationEmail(userId: string, now = new Date()): Promise<boolean> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, emailVerified: true } })
  if (!u || u.emailVerified) return false
  const mailer = getMailer()
  if (!mailer) {
    logger.warn('email verification requested but no email provider is configured')
    return false
  }
  const token = randomBytes(32).toString('hex')
  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier: identifier(userId) } }),
    prisma.verificationToken.create({ data: { identifier: identifier(userId), token: hash(token), expires: new Date(now.getTime() + TTL_MS) } }),
  ])
  try {
    await mailer.send(verificationEmail(u.email, `${env().NEXT_PUBLIC_APP_URL}/auth/verify-email?token=${token}`))
    return true
  } catch (err) {
    logger.error('verification email failed', { err: String(err), mailer: mailer.name })
    return false
  }
}

export type VerifyResult = 'verified' | 'invalid'

export async function verifyEmailToken(token: string, now = new Date()): Promise<VerifyResult> {
  if (!/^[a-f0-9]{64}$/.test(token)) return 'invalid'
  const row = await prisma.verificationToken.findUnique({ where: { token: hash(token) } })
  if (!row || !row.identifier.startsWith('verify-email:')) return 'invalid'
  // Single use: delete first; only the request that deletes it may verify.
  const del = await prisma.verificationToken.deleteMany({ where: { token: row.token } })
  if (del.count !== 1 || row.expires < now) return 'invalid'
  const userId = row.identifier.slice('verify-email:'.length)
  const r = await prisma.user.updateMany({ where: { id: userId, emailVerified: null }, data: { emailVerified: now } })
  if (r.count === 1) await prisma.auditLog.create({ data: { actorId: userId, action: 'EMAIL_VERIFIED', entity: 'User', entityId: userId } })
  return 'verified'
}
