// Fixed-window in-memory limiter. Fine for a single instance and for development.
// Replace with a shared store (Redis) behind this same function before scaling out.

const buckets = new Map<string, { count: number; resetAt: number }>()

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()) {
  const b = buckets.get(key)
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true as const }
  }
  if (b.count >= limit) return { ok: false as const, retryAfterMs: b.resetAt - now }
  b.count++
  return { ok: true as const }
}
