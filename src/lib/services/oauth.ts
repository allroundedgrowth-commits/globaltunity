// Sign-in with Google (optional; on when AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET are set).

import prisma from '@/lib/db/client'

export type GoogleResult =
  | { ok: true; user: { id: string; name: string | null; email: string; role: string; sessionVersion: number } }
  | { ok: false; reason: 'google-unverified' | 'use-password' }

export interface GoogleIdentity {
  providerAccountId: string
  email?: string | null
  emailVerified?: boolean | null
  name?: string | null
}

/**
 * Finds or creates the user for a Google identity and links the account.
 * - Google must say the email is verified.
 * - Accounts with two-factor sign-in must use password and code, so Google cannot skip the second factor.
 * - Linking to an existing account whose email was never verified here removes that account's
 *   password and ends its sessions: whoever registered the address may not own it.
 */
export async function resolveGoogleUser(g: GoogleIdentity, now = new Date()): Promise<GoogleResult> {
  const select = { id: true, name: true, email: true, role: true, sessionVersion: true, totpEnabledAt: true, emailVerified: true } as const
  const linked = await prisma.account.findUnique({
    where: { provider_providerAccountId: { provider: 'google', providerAccountId: g.providerAccountId } },
    select: { user: { select } },
  })
  if (linked) {
    if (linked.user.totpEnabledAt) return { ok: false, reason: 'use-password' }
    return { ok: true, user: linked.user }
  }

  if (!g.email || g.emailVerified !== true) return { ok: false, reason: 'google-unverified' }
  const email = g.email.trim().toLowerCase()
  const existing = await prisma.user.findUnique({ where: { email }, select })

  if (!existing) {
    const user = await prisma.user.create({
      data: {
        email, name: g.name?.slice(0, 100) ?? null, emailVerified: now, role: 'USER',
        profile: { create: {} },
        accounts: { create: { type: 'oidc', provider: 'google', providerAccountId: g.providerAccountId } },
      },
      select,
    })
    await prisma.auditLog.create({ data: { actorId: user.id, action: 'OAUTH_SIGNUP', entity: 'User', entityId: user.id, diff: JSON.stringify({ provider: 'google' }) } })
    return { ok: true, user }
  }

  if (existing.totpEnabledAt) return { ok: false, reason: 'use-password' }
  const unproven = !existing.emailVerified
  const user = await prisma.$transaction(async (tx) => {
    await tx.account.create({ data: { userId: existing.id, type: 'oidc', provider: 'google', providerAccountId: g.providerAccountId } })
    if (unproven) await tx.passwordResetToken.updateMany({ where: { userId: existing.id, usedAt: null }, data: { usedAt: now } })
    await tx.auditLog.create({ data: { actorId: existing.id, action: 'OAUTH_LINKED', entity: 'User', entityId: existing.id, diff: JSON.stringify({ provider: 'google', passwordRemoved: unproven }) } })
    return tx.user.update({
      where: { id: existing.id },
      data: unproven ? { emailVerified: now, password: null, sessionVersion: { increment: 1 } } : {},
      select,
    })
  })
  return { ok: true, user }
}
