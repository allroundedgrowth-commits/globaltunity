// Fixed-window in-memory limiter. Fine for a single instance and for development.
// Replace with a shared store (Redis) behind this same function before scaling out.

import { env } from '@/lib/env'

const buckets = new Map<string, { count: number; resetAt: number }>()

/**
 * RATE_LIMIT_SCALE multiplies every limit. It exists only for the local end-to-end suite,
 * which registers many accounts from one machine; env validation refuses it unless the
 * app URL is localhost.
 */
const scale = () => env().RATE_LIMIT_SCALE

export function rateLimit(key: string, baseLimit: number, windowMs: number, now = Date.now()) {
  const limit = baseLimit * scale()
  const b = buckets.get(key)
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true as const }
  }
  if (b.count >= limit) return { ok: false as const, retryAfterMs: b.resetAt - now }
  b.count++
  return { ok: true as const }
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
