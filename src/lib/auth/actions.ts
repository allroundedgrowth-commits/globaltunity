'use server'

import bcrypt from 'bcryptjs'
import { createHash, randomBytes } from 'node:crypto'
import { AuthError } from 'next-auth'
import { headers } from 'next/headers'
import prisma from '@/lib/db/client'
import { clientAddress, perClient, rateLimit } from '@/lib/rate-limit'
import { env } from '@/lib/env'
import { logger } from '@/lib/logger'
import { getMailer, passwordResetEmail } from '@/lib/email/mailer'
import { auth, signIn, signOut } from './index'
import { z } from 'zod'
import { AppError } from '@/lib/errors'
import { changePassword } from '@/lib/services/account'
import { registerSchema, loginSchema, forgotSchema, resetSchema, changePasswordSchema } from './schemas'

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string; field?: string; needsCode?: boolean }

async function clientKey(scope: string, extra = '') {
  return `${scope}:${clientAddress(await headers())}:${extra}`
}

const hashToken = (t: string) => createHash('sha256').update(t).digest('hex')

export async function registerAction(raw: unknown): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(raw)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    return { ok: false, error: issue.message, field: String(issue.path[0] ?? '') }
  }
  const { name, email, password } = parsed.data

  if (!(await rateLimit(await clientKey('register'), perClient(10, 300), 60 * 60 * 1000)).ok) {
    return { ok: false, error: 'Too many attempts. Try again later.' }
  }

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } })
  if (existing) return { ok: false, error: 'An account with this email already exists', field: 'email' }

  await prisma.user.create({
    data: {
      name,
      email,
      password: await bcrypt.hash(password, 12),
      role: 'USER',
      profile: { create: {} },
    },
  })
  return { ok: true }
}

export async function loginAction(raw: unknown, redirectTo = '/dashboard'): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, error: 'Invalid email or password' }

  if (!(await rateLimit(await clientKey('login', parsed.data.email), 8, 15 * 60 * 1000)).ok) {
    return { ok: false, error: 'Too many attempts. Try again in a few minutes.' }
  }

  // Only allow same-site relative redirects.
  const safeRedirect = redirectTo.startsWith('/') && !redirectTo.startsWith('//') ? redirectTo : '/dashboard'

  try {
    await signIn('credentials', { ...parsed.data, redirectTo: safeRedirect })
    return { ok: true }
  } catch (error) {
    if (error instanceof AuthError) {
      const code = (error as AuthError & { code?: string }).code
      if (code === 'mfa_required') return { ok: false, error: 'Enter the 6-digit code from your authenticator app, or a recovery code.', field: 'code', needsCode: true }
      if (code === 'mfa_invalid') return { ok: false, error: 'That code is not valid. Codes change every 30 seconds and work once.', field: 'code', needsCode: true }
      return { ok: false, error: 'Invalid email or password' }
    }
    throw error // includes the redirect signal
  }
}

export async function logoutAction() {
  await signOut({ redirectTo: '/' })
}

const GENERIC_RESET = 'If an account exists for that email, a reset link has been sent.'

export async function forgotPasswordAction(raw: unknown): Promise<ActionResult> {
  const parsed = forgotSchema.safeParse(raw)
  if (!parsed.success) return { ok: true, message: GENERIC_RESET }

  if (!(await rateLimit(await clientKey('forgot', parsed.data.email), 5, 60 * 60 * 1000)).ok) {
    return { ok: true, message: GENERIC_RESET }
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email }, select: { id: true, email: true } })
  if (user) {
    const token = randomBytes(32).toString('hex')
    await prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
    })
    // No email provider yet. In development, log the link; never do this in production.
    const mailer = getMailer()
    if (mailer) {
      try {
        await mailer.send(passwordResetEmail(user.email, `${env().NEXT_PUBLIC_APP_URL}/auth/reset-password?token=${token}`))
      } catch (err) {
        // Same reply to the visitor either way, so the response never reveals whether the account exists.
        logger.error('password reset email failed', { err, mailer: mailer.name })
      }
    } else {
      logger.warn('password reset requested but no email provider is configured')
    }
  }
  return { ok: true, message: GENERIC_RESET }
}

export async function resetPasswordAction(raw: unknown): Promise<ActionResult> {
  const parsed = resetSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }

  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(parsed.data.token) } })
  if (!record || record.usedAt || record.expiresAt < new Date()) {
    return { ok: false, error: 'This reset link is invalid or has expired.' }
  }

  const password = await bcrypt.hash(parsed.data.password, 12)
  await prisma.$transaction([
    prisma.user.update({ where: { id: record.userId }, data: { password } }),
    // Invalidate this token and any other outstanding ones for the user.
    prisma.passwordResetToken.updateMany({
      where: { userId: record.userId, usedAt: null },
      data: { usedAt: new Date() },
    }),
  ])
  return { ok: true, message: 'Password updated. You can sign in now.' }
}

/** Changes the signed-in user's password (current password, plus a code when two-factor is on). */
export async function changePasswordAction(raw: unknown): Promise<ActionResult> {
  const parsed = changePasswordSchema.safeParse(raw)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    return { ok: false, error: issue.message, field: String(issue.path[0] ?? '') }
  }
  const session = await auth()
  if (!session?.user?.id) return { ok: false, error: 'Sign in again to change your password' }
  if (!(await rateLimit(`password:change:${session.user.id}`, 5, 15 * 60 * 1000)).ok) return { ok: false, error: 'Too many attempts. Wait 15 minutes.' }
  try {
    await changePassword(session.user.id, parsed.data.current, parsed.data.password, parsed.data.code)
  } catch (e) {
    if (e instanceof AppError) return { ok: false, error: e.message }
    throw e
  }
  return { ok: true, message: 'Password changed.' }
}

/** Deletes the account and all its data (cascade). Requires the current password. */
export async function deleteAccountAction(raw: unknown): Promise<ActionResult> {
  const parsed = z.object({ password: z.string().min(1).max(72), confirm: z.literal('DELETE') }).safeParse(raw)
  if (!parsed.success) return { ok: false, error: 'Type DELETE and enter your password to confirm' }
  const session = await auth()
  if (!session?.user?.id) return { ok: false, error: 'Sign in again to delete your account' }
  if (!(await rateLimit(await clientKey('delete', session.user.id), 5, 60 * 60 * 1000)).ok) return { ok: false, error: 'Too many attempts. Try again later.' }

  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { password: true, role: true } })
  if (!user?.password || !(await bcrypt.compare(parsed.data.password, user.password))) return { ok: false, error: 'Password is incorrect' }
  if (user.role === 'SUPER_ADMIN' && (await prisma.user.count({ where: { role: 'SUPER_ADMIN' } })) <= 1) {
    return { ok: false, error: 'You are the only super admin. Make someone else super admin first.' }
  }
  await prisma.user.delete({ where: { id: session.user.id } })
  await signOut({ redirectTo: '/?deleted=1' })
  return { ok: true }
}
