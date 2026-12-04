// Edge-safe Auth.js config. Must not import Prisma or bcrypt: it is used by middleware.

import type { NextAuthConfig } from 'next-auth'
import type { UserRole } from '@/types'

const PROTECTED_PREFIXES = ['/dashboard', '/profile', '/applications', '/saved', '/onboarding', '/submit', '/account']

export const authConfig = {
  session: { strategy: 'jwt', maxAge: 60 * 60 * 24 * 14 },
  pages: { signIn: '/auth/login' },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl
      const role = auth?.user?.role

      if (pathname.startsWith('/admin')) {
        // The Edge middleware cannot read the database, so its JWT role may be stale
        // after a promotion or demotion. Require a signed-in user here and let the
        // admin layout re-read the current role and TOTP enrolment from the database.
        return !!auth?.user
      }
      if (pathname.startsWith('/api/admin')) {
        // There are currently no routes here. Keep this fail-closed claim check for
        // any future handler; that handler must also use the database-backed guard.
        return (role === 'ADMIN' || role === 'SUPER_ADMIN') && auth?.user?.mfa === true
      }
      if (PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
        return !!auth?.user
      }
      return true
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.role = (user.role ?? 'USER') as UserRole
        token.mfa = user.mfa === true
      }
      return token
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string
        session.user.role = (token.role ?? 'USER') as UserRole
        session.user.mfa = token.mfa === true
      }
      return session
    },
  },
} satisfies NextAuthConfig
