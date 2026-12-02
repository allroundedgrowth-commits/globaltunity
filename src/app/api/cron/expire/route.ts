import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { env } from '@/lib/env'
import { markExpired } from '@/lib/db/opportunities'
import { pruneCounters } from '@/lib/db/rate-limit'
import { logger } from '@/lib/logger'

export const dynamic = 'force-dynamic'

/**
 * Daily job (vercel.json). Vercel Cron calls it with `Authorization: Bearer <CRON_SECRET>`.
 * Without CRON_SECRET configured the route refuses every request.
 */
export async function GET(req: Request) {
  const secret = env().CRON_SECRET
  const got = req.headers.get('authorization') ?? ''
  const want = secret ? `Bearer ${secret}` : ''
  if (!secret || got.length !== want.length || !timingSafeEqual(Buffer.from(got), Buffer.from(want))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const expired = await markExpired()
  const pruned = await pruneCounters()
  logger.info('cron expire', { expired: expired.length, pruned })
  return NextResponse.json({ expired: expired.length, pruned })
}
