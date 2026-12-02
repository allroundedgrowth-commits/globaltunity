// Fixed-window counters in the database. Each step is a single conditional UPDATE or
// INSERT, so concurrent requests cannot push a counter past its limit.

import { Prisma } from '@prisma/client'
import prisma from './client'

export type RateResult = { ok: true } | { ok: false; retryAfterMs: number }

export async function hitCounter(key: string, limit: number, windowMs: number, now = new Date()): Promise<RateResult> {
  for (let attempt = 0; attempt < 4; attempt++) {
    // 1. Count this request inside a live window that still has room.
    const bumped = await prisma.rateLimit.updateMany({
      where: { key, resetAt: { gt: now }, count: { lt: limit } },
      data: { count: { increment: 1 } },
    })
    if (bumped.count === 1) return { ok: true }

    const row = await prisma.rateLimit.findUnique({ where: { key } })
    // 2. Live window and full: reject.
    if (row && row.resetAt > now) return { ok: false, retryAfterMs: row.resetAt.getTime() - now.getTime() }

    const resetAt = new Date(now.getTime() + windowMs)
    if (!row) {
      // 3a. First request for this key: create an empty window (or keep the one a
      // concurrent request just made), then go round and count this request in step 1.
      try {
        await prisma.rateLimit.upsert({ where: { key }, create: { key, count: 0, resetAt }, update: {} })
      } catch (e) {
        if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e
      }
      continue
    }
    // 3b. Window ended: start a new one, only if nobody else already did.
    const reset = await prisma.rateLimit.updateMany({ where: { key, resetAt: { lte: now } }, data: { count: 1, resetAt } })
    if (reset.count === 1) return { ok: true }
  }
  // Lost every race to other requests: treat as limited rather than letting it through.
  return { ok: false, retryAfterMs: 1000 }
}

/** Removes counters whose window has ended. Called by the expiry job. */
export async function pruneCounters(now = new Date()) {
  return (await prisma.rateLimit.deleteMany({ where: { resetAt: { lt: now } } })).count
}
