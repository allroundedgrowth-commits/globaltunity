// Rate limiting backed by the database (spec 13 R1), so limits hold across server
// instances and restarts. The storage logic lives in lib/db/rate-limit.ts.

import { env } from '@/lib/env'
import { hitCounter } from '@/lib/db/rate-limit'

/**
 * RATE_LIMIT_SCALE multiplies every limit. It exists only for the local end-to-end suite,
 * which registers many accounts from one machine; env validation refuses it unless the
 * app URL is localhost.
 */
const scale = () => env().RATE_LIMIT_SCALE

export async function rateLimit(key: string, baseLimit: number, windowMs: number, now = new Date()) {
  return hitCounter(key, baseLimit * scale(), windowMs, now)
}

/**
 * Client address for rate-limit keys. X-Forwarded-For is set by the client unless a
 * trusted proxy overwrites it, so it is only used when TRUST_PROXY=true (e.g. on Vercel
 * or behind a load balancer you control). Otherwise all clients share one key per
 * scope: stricter, but impossible to dodge by forging a header.
 */
export function clientAddress(h: Headers): string {
  if (!env().TRUST_PROXY) return 'shared'
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'shared'
}

/**
 * Limit for a per-client key. Without a trusted proxy every visitor shares one key, so
 * the per-client figure would cap the whole site; use the larger site-wide figure then.
 */
export const perClient = (perIp: number, siteWide: number) => (env().TRUST_PROXY ? perIp : siteWide)
