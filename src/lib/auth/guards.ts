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
 * Re-reads the role from the database so a demotion applies immediately,
 * not only when the JWT expires.
 */
export async function requireRole(...allowed: UserRole[]) {
  const user = await requireUser()
  const row = await prisma.user.findUnique({ where: { id: user.id }, select: { role: true } })
  if (!row || !allowed.includes(row.role as UserRole)) {
    throw new AppError('FORBIDDEN', 'Not allowed')
  }
  return { ...user, role: row.role as UserRole }
}

export const requireAdmin = () => requireRole('ADMIN', 'SUPER_ADMIN')
