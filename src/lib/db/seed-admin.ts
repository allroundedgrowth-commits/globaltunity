import type { Prisma, PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

export type SeedAdminResult = 'created' | 'reset' | 'unchanged'

/** Emails are stored the way the login form sends them: trimmed and lower case. */
export const normaliseEmail = (email: string) => email.trim().toLowerCase()

/**
 * Creates the owner's admin account, or leaves an existing one alone.
 *
 * With `reset` (SEED_ADMIN_RESET=true) an existing account with this email gets the
 * seed password, the SUPER_ADMIN role, and a bumped session version so every old
 * session is signed out. Two-factor settings are kept. The change is audit-logged.
 * The password is never logged.
 */
export async function seedAdmin(
  prisma: PrismaClient,
  opts: { email: string; password: string; name: string; reset: boolean; profile: Prisma.UserProfileCreateWithoutUserInput; bcryptRounds?: number },
): Promise<SeedAdminResult> {
  const email = normaliseEmail(opts.email)
  const existing = await prisma.user.findUnique({ where: { email } })
  const hash = () => bcrypt.hash(opts.password, opts.bcryptRounds ?? 12)

  if (!existing) {
    await prisma.user.create({
      data: { name: opts.name, email, password: await hash(), role: 'SUPER_ADMIN', profile: { create: opts.profile } },
    })
    return 'created'
  }
  if (!opts.reset) return 'unchanged'

  await prisma.$transaction([
    prisma.user.update({
      where: { id: existing.id },
      data: { password: await hash(), role: 'SUPER_ADMIN', sessionVersion: { increment: 1 } },
    }),
    prisma.auditLog.create({
      data: {
        actorId: null,
        action: 'ADMIN_RESET_BY_SEED',
        entity: 'User',
        entityId: existing.id,
        diff: JSON.stringify({ role: { from: existing.role, to: 'SUPER_ADMIN' }, password: 'changed' }),
      },
    }),
  ])
  return 'reset'
}
