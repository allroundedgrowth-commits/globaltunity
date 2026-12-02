'use server'

import { z } from 'zod'
import { requireUser } from './guards'
import { signOut } from './index'
import { AppError } from '@/lib/errors'
import { rateLimit } from '@/lib/rate-limit'
import { beginEnrolment, confirmEnrolment, disableMfa, regenerateRecoveryCodes } from '@/lib/services/mfa'

type R<T = object> = ({ ok: true } & T) | { ok: false; error: string }
const code = z.string().trim().min(6).max(20)

async function run<T extends object>(scope: string, fn: (userId: string) => Promise<T>): Promise<R<T>> {
  const user = await requireUser()
  if (!(await rateLimit(`mfa:${scope}:${user.id}`, 10, 15 * 60 * 1000)).ok) return { ok: false, error: 'Too many attempts. Wait 15 minutes.' }
  try {
    return { ok: true, ...(await fn(user.id)) }
  } catch (e) {
    if (e instanceof AppError) return { ok: false, error: e.message }
    throw e
  }
}

export const beginEnrolmentAction = async () => run('begin', (id) => beginEnrolment(id))

export const confirmEnrolmentAction = async (raw: string) =>
  run('confirm', async (id) => {
    const c = code.safeParse(raw)
    if (!c.success) throw new AppError('VALIDATION', 'Enter the 6-digit code')
    return { codes: await confirmEnrolment(id, c.data) }
  })

export const disableMfaAction = async (password: string, raw: string) =>
  run('disable', async (id) => {
    const c = code.safeParse(raw)
    if (!c.success || !password) throw new AppError('VALIDATION', 'Enter your password and a code')
    await disableMfa(id, password, c.data)
    return {}
  })

export const regenerateCodesAction = async (raw: string) =>
  run('regen', async (id) => {
    const c = code.safeParse(raw)
    if (!c.success) throw new AppError('VALIDATION', 'Enter a code')
    return { codes: await regenerateRecoveryCodes(id, c.data) }
  })

/** The current session predates two-factor setup, so it cannot be upgraded: sign in again. */
export async function signInAgainAction() {
  await signOut({ redirectTo: '/auth/login?reauth=1' })
}
