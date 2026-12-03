import { NextResponse } from 'next/server'
import prisma from '@/lib/db/client'
import { env } from '@/lib/env'
import { logger } from '@/lib/logger'

export const dynamic = 'force-dynamic'

/**
 * Liveness, database reachability, and whether the environment configuration is valid.
 * Reveals no configuration values or variable names; those appear only in the server log.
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
  try {
    await prisma.$queryRaw`SELECT 1`
    const ok = config === 'ok'
    return NextResponse.json({ status: ok ? 'ok' : 'degraded', db: 'ok', config, ms: Date.now() - started }, { status: ok ? 200 : 503 })
  } catch {
    return NextResponse.json({ status: 'degraded', db: 'unreachable', config }, { status: 503 })
  }
}
