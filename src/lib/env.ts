// Validated server environment (spec 01 R2). Import `env` instead of reading process.env.
// Validation runs on first use, so a misconfigured deployment fails with a clear message.

import { z } from 'zod'

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    AUTH_SECRET: z.string().min(32, 'AUTH_SECRET must be at least 32 characters (openssl rand -base64 32)'),
    NEXT_PUBLIC_APP_URL: z.string().url(),
    OPENAI_API_KEY: z.string().optional().transform((s) => s || undefined),
    AI_MODEL: z.string().default('gpt-4o-mini'),
    RATE_LIMIT_SCALE: z.coerce.number().int().min(1).default(1),
    RESEND_API_KEY: z.string().optional().transform((s) => s || undefined),
    EMAIL_FROM: z.string().optional().transform((s) => s || undefined),
    EMAIL_OUTBOX: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
    EMAIL_REPLY_TO: z.string().email().optional().or(z.literal('').transform(() => undefined)),
    TRUST_PROXY: z.enum(['true', 'false']).transform((v) => v === 'true'),
    CRON_SECRET: z.string().min(16, 'CRON_SECRET must be at least 16 characters').optional().or(z.literal('').transform(() => undefined)),
    VERCEL_ENV: z.enum(['production', 'preview', 'development']).optional(),
    // Optional integrations: each feature turns on when its variables are set.
    AUTH_GOOGLE_ID: z.string().optional().transform((s) => s || undefined),
    AUTH_GOOGLE_SECRET: z.string().optional().transform((s) => s || undefined),
    BLOB_READ_WRITE_TOKEN: z.string().optional().transform((s) => s || undefined),
    BLOB_STORE_ID: z.string().optional().transform((s) => s || undefined),
    // Trimmed because pasted values often carry a trailing space or newline.
    PAYSTACK_SECRET_KEY: z.string().optional().transform((s) => s?.trim() || undefined)
      .refine((s) => !s || /^sk_(test|live)_\S+$/.test(s), 'PAYSTACK_SECRET_KEY must be the secret key that starts with sk_test_ or sk_live_. The public key (pk_...) does not work'),
    PAYSTACK_PLAN_CODE: z.string().optional().transform((s) => s?.trim() || undefined)
      .refine((s) => !s || /^PLN_\S+$/.test(s), 'PAYSTACK_PLAN_CODE must be the plan code that starts with PLN_ (Paystack -> Plans -> your plan). A payment page link such as paystack.shop/pay/... does not work'),
    PAYSTACK_CAMPAIGN_AMOUNT_MINOR: z.preprocess((v) => v === '' || v === undefined ? undefined : v, z.coerce.number().int().min(100).max(100_000_000).optional()),
    PAYSTACK_CAMPAIGN_CURRENCY: z.string().trim().toUpperCase().regex(/^(KES|USD)$/, 'Use KES or USD').optional().or(z.literal('').transform(() => undefined)),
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
    if (e.PAYSTACK_PLAN_CODE && !e.PAYSTACK_SECRET_KEY) {
      ctx.addIssue({ code: 'custom', path: ['PAYSTACK_SECRET_KEY'], message: 'Set PAYSTACK_SECRET_KEY to enable applicant Pro' })
    }
    if (!!e.PAYSTACK_CAMPAIGN_AMOUNT_MINOR !== !!e.PAYSTACK_CAMPAIGN_CURRENCY) {
      ctx.addIssue({ code: 'custom', path: ['PAYSTACK_CAMPAIGN_CURRENCY'], message: 'Set PAYSTACK_CAMPAIGN_AMOUNT_MINOR and PAYSTACK_CAMPAIGN_CURRENCY together' })
    }
    if (e.PAYSTACK_CAMPAIGN_AMOUNT_MINOR && !e.PAYSTACK_SECRET_KEY) {
      ctx.addIssue({ code: 'custom', path: ['PAYSTACK_SECRET_KEY'], message: 'Set PAYSTACK_SECRET_KEY to enable funder campaigns' })
    }
    if (!!e.AUTH_GOOGLE_ID !== !!e.AUTH_GOOGLE_SECRET) {
      ctx.addIssue({ code: 'custom', path: ['AUTH_GOOGLE_SECRET'], message: 'Set AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET together' })
    }
    if (e.VERCEL_ENV === 'production' && isLocal(e.NEXT_PUBLIC_APP_URL)) {
      ctx.addIssue({ code: 'custom', path: ['NEXT_PUBLIC_APP_URL'], message: 'Set NEXT_PUBLIC_APP_URL to the public https:// address' })
    }
    if (e.NODE_ENV === 'production' && e.NEXT_PUBLIC_APP_URL.startsWith('http://') && !isLocal(e.NEXT_PUBLIC_APP_URL)) {
      ctx.addIssue({ code: 'custom', path: ['NEXT_PUBLIC_APP_URL'], message: 'Use an https:// URL in production' })
    }
  })

export type Env = z.infer<typeof schema>

export const isLocalUrl = (url: string) => isLocal(url)

function isLocal(url: string) {
  try {
    return ['localhost', '127.0.0.1', '::1'].includes(new URL(url).hostname)
  } catch {
    return false
  }
}

/**
 * Platform defaults applied before validation. On Vercel:
 * - the public URL falls back to the production domain Vercel assigns;
 * - TRUST_PROXY defaults to true, because Vercel overwrites X-Forwarded-For
 *   (https://vercel.com/docs/headers/request-headers).
 * Explicit settings always win.
 */
function withDefaults(src: Record<string, string | undefined>) {
  const onVercel = src.VERCEL === '1'
  const vercelUrl = src.VERCEL_PROJECT_PRODUCTION_URL ? `https://${src.VERCEL_PROJECT_PRODUCTION_URL}` : undefined
  return {
    ...src,
    NEXT_PUBLIC_APP_URL: src.NEXT_PUBLIC_APP_URL || (onVercel ? vercelUrl : undefined) || 'http://localhost:3000',
    TRUST_PROXY: src.TRUST_PROXY || (onVercel ? 'true' : 'false'),
  }
}

export function parseEnv(source: Record<string, string | undefined>): Env {
  const r = schema.safeParse(withDefaults(source))
  if (!r.success) {
    const lines = r.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n')
    throw new Error(`Invalid environment configuration:\n${lines}`)
  }
  return r.data
}

let cached: Env | undefined
export const env = (): Env => (cached ??= parseEnv(process.env))
