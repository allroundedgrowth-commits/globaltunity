import NextAuth, { CredentialsSignin } from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import Google from 'next-auth/providers/google'
import bcrypt from 'bcryptjs'
import prisma from '@/lib/db/client'
import { consumeSecondFactor } from '@/lib/services/mfa'
import { resolveGoogleUser } from '@/lib/services/oauth'
import { authConfig } from './auth.config'
import { loginSchema } from './schemas'
import type { UserRole } from '@/types'

/** Password was right but the account needs a second factor that was not given. */
export class MfaRequired extends CredentialsSignin {
  code = 'mfa_required'
}
/** Password was right but the second factor was wrong, reused or expired. */
export class MfaInvalid extends CredentialsSignin {
  code = 'mfa_invalid'
}

/**
 * Google sign-in is on when both variables are set. Read directly rather than through env(),
 * so a mistake in an unrelated setting cannot switch sign-in off for everyone.
 */
export const googleEnabled = () => !!(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET)

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {}, code: {} },
      async authorize(raw) {
        const parsed = loginSchema.safeParse(raw)
        if (!parsed.success) return null

        const user = await prisma.user.findUnique({ where: { email: parsed.data.email } })
        if (!user?.password) return null
        if (!(await bcrypt.compare(parsed.data.password, user.password))) return null

        let mfa = false
        if (user.totpEnabledAt) {
          if (!parsed.data.code) throw new MfaRequired()
          if (!(await consumeSecondFactor(user.id, parsed.data.code)).ok) throw new MfaInvalid()
          mfa = true
        }
        return { id: user.id, name: user.name, email: user.email, role: user.role as UserRole, mfa, sessionVersion: user.sessionVersion }
      },
    }),
    ...(googleEnabled() ? [Google({ clientId: process.env.AUTH_GOOGLE_ID, clientSecret: process.env.AUTH_GOOGLE_SECRET })] : []),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ account, profile }) {
      if (account?.provider !== 'google') return true
      const r = await resolveGoogleUser({ providerAccountId: account.providerAccountId, email: profile?.email, emailVerified: profile?.email_verified as boolean | undefined, name: profile?.name })
      return r.ok ? true : `/auth/login?error=${r.reason}`
    },
    async jwt({ token, user, account, profile }) {
      if (account?.provider === 'google') {
        const r = await resolveGoogleUser({ providerAccountId: account.providerAccountId, email: profile?.email, emailVerified: profile?.email_verified as boolean | undefined, name: profile?.name })
        if (!r.ok) return null
        // A Google session never counts as two-factor: admin pages still need password and code.
        return { ...token, id: r.user.id, name: r.user.name, email: r.user.email, role: r.user.role as UserRole, mfa: false, sv: r.user.sessionVersion }
      }
      if (user) {
        return { ...token, id: user.id, role: (user.role ?? 'USER') as UserRole, mfa: user.mfa === true, sv: user.sessionVersion ?? 0 }
      }
      // Every later check: end the session if the account is gone or its sessions were revoked
      // (password changed or reset, "sign out everywhere"), and pick up role changes.
      if (!token.id) return null
      const u = await prisma.user.findUnique({ where: { id: token.id }, select: { role: true, sessionVersion: true } })
      if (!u || u.sessionVersion !== (token.sv ?? 0)) return null
      return { ...token, role: u.role as UserRole }
    },
  },
})
