import NextAuth from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import prisma from '@/lib/db/client'
import { authConfig } from './auth.config'
import { loginSchema } from './schemas'

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = loginSchema.safeParse(raw)
        if (!parsed.success) return null

        const user = await prisma.user.findUnique({ where: { email: parsed.data.email } })
        if (!user?.password) return null

        const ok = await bcrypt.compare(parsed.data.password, user.password)
        if (!ok) return null

        return { id: user.id, name: user.name, email: user.email, role: user.role as 'USER' | 'ADMIN' | 'SUPER_ADMIN' }
      },
    }),
  ],
})
