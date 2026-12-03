import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { env } from '@/lib/env'
import { markExpired } from '@/lib/db/opportunities'
import { pruneCounters } from '@/lib/db/rate-limit'
import { logger } from '@/lib/logger'
import { sendDeadlineReminders } from '@/lib/services/reminders'
import { resyncDueSubscriptions } from '@/lib/services/billing'
import { refreshAllFeeds } from '@/lib/services/feeds'

export const dynamic = 'force-dynamic'
// Reminder emails are paced to the email provider's rate limit.
export const maxDuration = 300

/**
 * Daily job (vercel.json): expire listings, prune rate-limit counters, send deadline reminders.
 * Vercel Cron calls it with `Authorization: Bearer <CRON_SECRET>`.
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
  const reminders = await sendDeadlineReminders()
  const billing = await resyncDueSubscriptions()
  const feeds = await refreshAllFeeds()
  logger.info('cron daily', { expired: expired.length, pruned, reminders, billing, feeds })
  return NextResponse.json({ expired: expired.length, pruned, reminders, billing, feeds })
}
