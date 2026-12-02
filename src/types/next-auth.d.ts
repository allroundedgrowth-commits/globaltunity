import type { DefaultSession } from 'next-auth'
import type { UserRole } from '@/types'

declare module 'next-auth' {
  interface User {
    role?: UserRole
    mfa?: boolean
  }
  interface Session {
    user: {
      id: string
      role: UserRole
      /** True when this session was created with a second factor. */
      mfa: boolean
    } & DefaultSession['user']
  }
}

declare module '@auth/core/jwt' {
  interface JWT {
    id?: string
    role?: UserRole
    mfa?: boolean
  }
}
