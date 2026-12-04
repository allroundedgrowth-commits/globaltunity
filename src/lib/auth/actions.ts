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
import { changePassword, revokeAllSessions } from '@/lib/services/account'
import { deleteStoredFiles } from '@/lib/services/documents'
import { assertOrganizationsCanBeHandedOver, handOverOrganizations } from '@/lib/services/organizations'
import { sendVerificationEmail, verifyEmailToken } from '@/lib/services/email-verification'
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

  const user = await prisma.user.create({
    data: {
      name,
      email,
      password: await bcrypt.hash(password, 12),
      role: 'USER',
      profile: { create: {} },
    },
    select: { id: true },
  })
  // Best effort: the account works without it; the dashboard offers to resend.
  await sendVerificationEmail(user.id).catch((err) => logger.error('verification email failed', { err: String(err) }))
  return { ok: true }
}

/** Sends a new confirmation link to the signed-in user's email. */
export async function resendVerificationAction(): Promise<ActionResult> {
  const session = await auth()
  if (!session?.user?.id) return { ok: false, error: 'Sign in again' }
  if (!(await rateLimit(`verify:resend:${session.user.id}`, 3, 60 * 60 * 1000)).ok) return { ok: false, error: 'We sent several emails already. Check your inbox and spam folder, or try again in an hour.' }
  return (await sendVerificationEmail(session.user.id))
    ? { ok: true, message: 'Sent. Check your inbox for a link from Globetunity.' }
    : { ok: false, error: 'We could not send the email right now. Try again later.' }
}

export async function verifyEmailAction(token: string): Promise<ActionResult> {
  if (!(await rateLimit(await clientKey('verify'), perClient(20, 200), 60 * 60 * 1000)).ok) return { ok: false, error: 'Too many attempts. Try again later.' }
  return (await verifyEmailToken(String(token ?? ''))) === 'verified'
    ? { ok: true, message: 'Email confirmed. You will now get deadline reminders.' }
    : { ok: false, error: 'This link is invalid or has expired. Sign in and ask for a new one from your dashboard.' }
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
      // A wrong email or password is CredentialsSignin. Anything else (e.g. the database
      // is unreachable) is logged so it shows in the server logs; the user still sees the generic message.
      if (error.type !== 'CredentialsSignin') console.error(`[login] ${error.type}: ${error.cause?.err?.message ?? error.message}`)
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
    // A reset also signs out every existing session.
    prisma.user.update({ where: { id: record.userId }, data: { password, sessionVersion: { increment: 1 } } }),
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
  // Every session has ended, this one included: sign in again with the new password.
  await signOut({ redirectTo: '/auth/login?changed=1' })
  return { ok: true, message: 'Password changed.' }
}

/** Signs out every device, including this one. */
export async function signOutEverywhereAction() {
  const session = await auth()
  if (session?.user?.id) await revokeAllSessions(session.user.id)
  await signOut({ redirectTo: '/auth/login?signedout=1' })
}

/** Deletes the account and all its data (cascade). Requires the current password. */
export async function deleteAccountAction(raw: unknown): Promise<ActionResult> {
  const parsed = z.object({ password: z.string().max(72), confirm: z.literal('DELETE') }).safeParse(raw)
  if (!parsed.success) return { ok: false, error: 'Type DELETE and enter your password to confirm' }
  const session = await auth()
  if (!session?.user?.id) return { ok: false, error: 'Sign in again to delete your account' }
  if (!(await rateLimit(await clientKey('delete', session.user.id), 5, 60 * 60 * 1000)).ok) return { ok: false, error: 'Too many attempts. Try again later.' }

  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { password: true, role: true } })
  if (!user) return { ok: false, error: 'Sign in again to delete your account' }
  // Accounts that sign in with Google have no password; the session and typing DELETE confirm it.
  if (user.password && !(await bcrypt.compare(parsed.data.password, user.password))) return { ok: false, error: 'Password is incorrect' }
  if (user.role === 'SUPER_ADMIN' && (await prisma.user.count({ where: { role: 'SUPER_ADMIN' } })) <= 1) {
    return { ok: false, error: 'You are the only super admin. Make someone else super admin first.' }
  }
  try { await assertOrganizationsCanBeHandedOver(session.user.id) }
  catch (e) { if (e instanceof AppError) return { ok: false, error: e.message }; throw e }
  await deleteStoredFiles({ userId: session.user.id })
  await handOverOrganizations(session.user.id)
  await prisma.user.delete({ where: { id: session.user.id } })
  await signOut({ redirectTo: '/?deleted=1' })
  return { ok: true }
}

/** Turns deadline reminder emails on or off. */
export async function setEmailRemindersAction(on: boolean): Promise<ActionResult> {
  const session = await auth()
  if (!session?.user?.id) return { ok: false, error: 'Sign in again' }
  await prisma.userProfile.upsert({ where: { userId: session.user.id }, update: { emailReminders: on === true }, create: { userId: session.user.id, emailReminders: on === true } })
  return { ok: true, message: on ? 'Reminder emails are on.' : 'Reminder emails are off.' }
}
