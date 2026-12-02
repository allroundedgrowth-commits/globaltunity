import NextAuth, { CredentialsSignin } from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import prisma from '@/lib/db/client'
import { consumeSecondFactor } from '@/lib/services/mfa'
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
        return { id: user.id, name: user.name, email: user.email, role: user.role as UserRole, mfa }
      },
    }),
  ],
})
