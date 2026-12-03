import { redirect } from 'next/navigation'
import { auth } from './index'
import prisma from '@/lib/db/client'
import { AppError } from '@/lib/errors'
import type { UserRole } from '@/types'

export async function requireUser() {
  const session = await auth()
  if (!session?.user?.id) throw new AppError('UNAUTHENTICATED', 'Sign in required')
  return session.user
}

/**
 * Re-reads the role from the database so a demotion applies immediately, not only
 * when the JWT expires. Admin roles also need two-factor sign-in turned on and a
 * session created with it (spec 13 R3.7).
 */
export async function requireRole(...allowed: UserRole[]) {
  const user = await requireUser()
  const row = await prisma.user.findUnique({ where: { id: user.id }, select: { role: true, totpEnabledAt: true } })
  if (!row || !allowed.includes(row.role as UserRole)) {
    throw new AppError('FORBIDDEN', 'Not allowed')
  }
  if ((row.role === 'ADMIN' || row.role === 'SUPER_ADMIN') && (!row.totpEnabledAt || user.mfa !== true)) {
    throw new AppError('FORBIDDEN', 'Two-factor sign-in is required for admin work')
  }
  return { ...user, role: row.role as UserRole }
}

export const requireAdmin = () => requireRole('ADMIN', 'SUPER_ADMIN')

/**
 * For signed-in pages. Middleware cannot see revoked sessions (it has no database), and pages
 * render alongside their layout, so each page must handle a missing session itself.
 */
export async function pageSession() {
  const session = await auth()
  if (!session?.user?.id) redirect('/auth/login')
  return session
}
