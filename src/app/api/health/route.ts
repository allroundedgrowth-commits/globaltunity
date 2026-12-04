import { NextResponse } from 'next/server'
import prisma from '@/lib/db/client'
import { env } from '@/lib/env'
import { logger } from '@/lib/logger'
import { billingStatus, type BillingStatus } from '@/lib/services/billing'
import { campaignFee } from '@/lib/services/campaigns'

export const dynamic = 'force-dynamic'

/**
 * Liveness, database reachability, whether the environment configuration is valid, and
 * whether Pro payments can be sold (see BillingStatus). Reveals no configuration values or
 * variable names; those appear only in the server log. Billing never changes the HTTP status:
 * the site works without payments.
 */
export async function GET() {
  const started = Date.now()
  let config: 'ok' | 'invalid' = 'ok'
  try {
    env()
  } catch (err) {
    config = 'invalid'
    logger.error('invalid environment configuration', { err: String((err as Error).message) })
  }
  const billing: BillingStatus | 'unknown' = config === 'ok' ? await billingStatus() : 'unknown'
  const campaignBilling: 'ok' | 'off' | 'unknown' = config === 'ok' ? campaignFee() ? 'ok' : 'off' : 'unknown'
  try {
    await prisma.$queryRaw`SELECT 1`
    const ok = config === 'ok'
    return NextResponse.json({ status: ok ? 'ok' : 'degraded', db: 'ok', config, billing, campaignBilling, ms: Date.now() - started }, { status: ok ? 200 : 503 })
  } catch {
    return NextResponse.json({ status: 'degraded', db: 'unreachable', config, billing, campaignBilling }, { status: 503 })
  }
}
