'use server'

import bcrypt from 'bcryptjs'
import { createHash, randomBytes } from 'node:crypto'
import { AuthError } from 'next-auth'
import { headers } from 'next/headers'
import prisma from '@/lib/db/client'
import { rateLimit } from '@/lib/rate-limit'
import { signIn, signOut } from './index'
import { registerSchema, loginSchema, forgotSchema, resetSchema } from './schemas'

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string; field?: string }

async function clientKey(scope: string, extra = '') {
  const h = await headers()
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  return `${scope}:${ip}:${extra}`
}

const hashToken = (t: string) => createHash('sha256').update(t).digest('hex')

export async function registerAction(raw: unknown): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(raw)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    return { ok: false, error: issue.message, field: String(issue.path[0] ?? '') }
  }
  const { name, email, password } = parsed.data

  if (!rateLimit(await clientKey('register'), 10, 60 * 60 * 1000).ok) {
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

  if (!rateLimit(await clientKey('login', parsed.data.email), 8, 15 * 60 * 1000).ok) {
    return { ok: false, error: 'Too many attempts. Try again in a few minutes.' }
  }

  // Only allow same-site relative redirects.
  const safeRedirect = redirectTo.startsWith('/') && !redirectTo.startsWith('//') ? redirectTo : '/dashboard'

  try {
    await signIn('credentials', { ...parsed.data, redirectTo: safeRedirect })
    return { ok: true }
  } catch (error) {
    if (error instanceof AuthError) return { ok: false, error: 'Invalid email or password' }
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

  if (!rateLimit(await clientKey('forgot', parsed.data.email), 5, 60 * 60 * 1000).ok) {
    return { ok: true, message: GENERIC_RESET }
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email }, select: { id: true } })
  if (user) {
    const token = randomBytes(32).toString('hex')
    await prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
    })
    // No email provider yet. In development, log the link; never do this in production.
    if (process.env.NODE_ENV !== 'production') {
      console.info(`[dev] password reset link: ${process.env.NEXT_PUBLIC_APP_URL}/auth/reset-password?token=${token}`)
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
