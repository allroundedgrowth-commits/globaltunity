// Account changes made by the signed-in user.

import bcrypt from 'bcryptjs'
import prisma from '@/lib/db/client'
import { AppError } from '@/lib/errors'
import { consumeSecondFactor } from './mfa'

/**
 * Changes the password. Needs the current password, and a second-factor code when
 * two-factor sign-in is on. Outstanding reset links stop working and every session ends.
 */
export async function changePassword(userId: string, current: string, next: string, code?: string, now = new Date()) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { password: true, totpEnabledAt: true } })
  if (u && !u.password) throw new AppError('VALIDATION', 'You sign in with Google, so there is no password to change. To add one, use "Forgot password" on the sign-in page.')
  if (!u?.password || !(await bcrypt.compare(current, u.password))) throw new AppError('VALIDATION', 'Current password is incorrect')
  if (current === next) throw new AppError('VALIDATION', 'Choose a password different from the current one')
  if (u.totpEnabledAt) {
    if (!code) throw new AppError('VALIDATION', 'Enter a code from your authenticator app, or a recovery code')
    if (!(await consumeSecondFactor(userId, code, now)).ok) throw new AppError('VALIDATION', 'That code is not valid')
  }
  const hash = await bcrypt.hash(next, 12)
  await prisma.$transaction(async (tx) => {
    // Conditional on the hash just checked, so two changes racing cannot both apply.
    // Bumping sessionVersion signs out every session, including this one.
    const r = await tx.user.updateMany({ where: { id: userId, password: u.password }, data: { password: hash, sessionVersion: { increment: 1 } } })
    if (r.count !== 1) throw new AppError('CONFLICT', 'Your password changed while saving. Try again.')
    await tx.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } })
    await tx.auditLog.create({ data: { actorId: userId, action: 'PASSWORD_CHANGED', entity: 'User', entityId: userId } })
  })
}

/** Ends every session for the user, on all devices. */
export async function revokeAllSessions(userId: string) {
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { sessionVersion: { increment: 1 } } }),
    prisma.auditLog.create({ data: { actorId: userId, action: 'SESSIONS_REVOKED', entity: 'User', entityId: userId } }),
  ])
}
