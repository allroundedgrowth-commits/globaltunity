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

      if (pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) {
        if (role !== 'ADMIN' && role !== 'SUPER_ADMIN') return false
        // Admins need a session created with a second factor (spec 13 R3.7).
        if (!auth?.user?.mfa) return Response.redirect(new URL('/account/security?reason=admin', request.nextUrl))
        return true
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
