import { NextResponse } from 'next/server'
import { env } from '@/lib/env'
import { logger } from '@/lib/logger'
import { verifyPaystackSignature } from '@/lib/billing/paystack'
import { handlePaystackEvent } from '@/lib/services/billing'
import { handleCampaignPaystackEvent } from '@/lib/services/campaigns'

export const dynamic = 'force-dynamic'

/**
 * Paystack webhook. Set in Paystack Dashboard -> Settings -> API Keys & Webhooks:
 * https://<your-domain>/api/webhooks/paystack
 * Errors return 500 so Paystack retries; unknown events get 200.
 */
export async function POST(req: Request) {
  const secret = env().PAYSTACK_SECRET_KEY
  if (!secret) return NextResponse.json({ error: 'Payments are not set up' }, { status: 404 })
  const raw = await req.text()
  if (raw.length > 1_000_000 || !verifyPaystackSignature(raw, req.headers.get('x-paystack-signature'), secret)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }
  let event: { event?: string; data?: Record<string, unknown> }
  try {
    event = JSON.parse(raw)
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }
  try {
    if (!(await handleCampaignPaystackEvent(event))) await handlePaystackEvent(event)
  } catch (err) {
    logger.error('Paystack webhook failed', { event: event.event, err: String(err) })
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 })
  }
  return NextResponse.json({ received: true })
}
