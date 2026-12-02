import { z } from 'zod'

const email = z.string().trim().toLowerCase().email().max(254)
// bcrypt only uses the first 72 bytes, so cap the length.
const password = z.string().min(8, 'Use at least 8 characters').max(72)

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  email,
  password,
})

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(72),
  // TOTP code (6 digits) or recovery code (xxxx-xxxx). Optional: only asked for when enabled.
  code: z.string().trim().max(20).optional().transform((s) => s || undefined),
})

export const forgotSchema = z.object({ email })

export const resetSchema = z.object({
  token: z.string().min(20).max(200),
  password,
})

export const changePasswordSchema = z
  .object({
    current: z.string().min(1, 'Enter your current password').max(72),
    password,
    confirm: z.string().max(72),
    code: z.string().trim().max(20).optional().transform((s) => s || undefined),
  })
  .refine((v) => v.password === v.confirm, { message: 'The new passwords do not match', path: ['confirm'] })

export type RegisterInput = z.infer<typeof registerSchema>
