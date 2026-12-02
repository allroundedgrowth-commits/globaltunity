// Edge-safe Auth.js config. Must not import Prisma or bcrypt: it is used by middleware.

import type { NextAuthConfig } from 'next-auth'
import type { UserRole } from '@/types'

const PROTECTED_PREFIXES = ['/dashboard', '/profile', '/applications', '/saved', '/onboarding', '/submit']

export const authConfig = {
  session: { strategy: 'jwt', maxAge: 60 * 60 * 24 * 14 },
  pages: { signIn: '/auth/login' },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl
      const role = auth?.user?.role

      if (pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) {
        return role === 'ADMIN' || role === 'SUPER_ADMIN'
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
      }
      return token
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string
        session.user.role = (token.role ?? 'USER') as UserRole
      }
      return session
    },
  },
} satisfies NextAuthConfig
