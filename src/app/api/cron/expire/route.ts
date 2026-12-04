import { NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { env } from '@/lib/env'
import { markExpired } from '@/lib/db/opportunities'
import { pruneCounters } from '@/lib/db/rate-limit'
import { logger } from '@/lib/logger'
import { sendDeadlineReminders } from '@/lib/services/reminders'
import { resyncDueSubscriptions } from '@/lib/services/billing'
import { refreshAllFeeds } from '@/lib/services/feeds'
import { checkLinks, pruneSearchMisses } from '@/lib/services/curation'
import { purgeExpiredCampaignData } from '@/lib/services/campaigns'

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
  // Privacy deletion runs first, before email and network work can consume the cron budget.
  const campaigns = await purgeExpiredCampaignData()
  const expired = await markExpired()
  const pruned = await pruneCounters()
  const reminders = await sendDeadlineReminders()
  const billing = await resyncDueSubscriptions()
  const feeds = await refreshAllFeeds()
  // Search-miss pruning also runs before the slow link checker.
  const searchMissesPruned = await pruneSearchMisses()
  // Test servers set LINK_CHECKS=off so test runs never contact real websites.
  const links = process.env.LINK_CHECKS === 'off' ? { skipped: true } : await checkLinks({ limit: 60, budgetMs: 90_000 })
  logger.info('cron daily', { expired: expired.length, pruned, reminders, billing, feeds, campaigns, links, searchMissesPruned })
  return NextResponse.json({ expired: expired.length, pruned, reminders, billing, feeds, campaigns, links, searchMissesPruned })
}
