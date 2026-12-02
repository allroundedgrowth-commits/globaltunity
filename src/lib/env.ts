// Validated server environment (spec 01 R2). Import `env` instead of reading process.env.
// Validation runs on first use, so a misconfigured deployment fails with a clear message.

import { z } from 'zod'

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    AUTH_SECRET: z.string().min(32, 'AUTH_SECRET must be at least 32 characters (openssl rand -base64 32)'),
    NEXT_PUBLIC_APP_URL: z.string().url().default('http://localhost:3000'),
    OPENAI_API_KEY: z.string().optional().transform((s) => s || undefined),
    AI_MODEL: z.string().default('gpt-4o-mini'),
    RATE_LIMIT_SCALE: z.coerce.number().int().min(1).default(1),
    RESEND_API_KEY: z.string().optional().transform((s) => s || undefined),
    EMAIL_FROM: z.string().optional().transform((s) => s || undefined),
    EMAIL_OUTBOX: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
    TRUST_PROXY: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  })
  .superRefine((e, ctx) => {
    if (e.RATE_LIMIT_SCALE !== 1 && !isLocal(e.NEXT_PUBLIC_APP_URL)) {
      ctx.addIssue({ code: 'custom', path: ['RATE_LIMIT_SCALE'], message: 'RATE_LIMIT_SCALE is for local tests only; it is refused unless the app URL is localhost' })
    }
    if (e.EMAIL_OUTBOX && !isLocal(e.NEXT_PUBLIC_APP_URL)) {
      ctx.addIssue({ code: 'custom', path: ['EMAIL_OUTBOX'], message: 'EMAIL_OUTBOX is for local tests only; it is refused unless the app URL is localhost' })
    }
    if (!!e.RESEND_API_KEY !== !!e.EMAIL_FROM) {
      ctx.addIssue({ code: 'custom', path: ['EMAIL_FROM'], message: 'Set RESEND_API_KEY and EMAIL_FROM together' })
    }
    if (e.NODE_ENV === 'production' && e.NEXT_PUBLIC_APP_URL.startsWith('http://') && !isLocal(e.NEXT_PUBLIC_APP_URL)) {
      ctx.addIssue({ code: 'custom', path: ['NEXT_PUBLIC_APP_URL'], message: 'Use an https:// URL in production' })
    }
  })

export type Env = z.infer<typeof schema>

function isLocal(url: string) {
  try {
    return ['localhost', '127.0.0.1', '::1'].includes(new URL(url).hostname)
  } catch {
    return false
  }
}

export function parseEnv(source: Record<string, string | undefined>): Env {
  const r = schema.safeParse(source)
  if (!r.success) {
    const lines = r.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n')
    throw new Error(`Invalid environment configuration:\n${lines}`)
  }
  return r.data
}

let cached: Env | undefined
export const env = (): Env => (cached ??= parseEnv(process.env))
