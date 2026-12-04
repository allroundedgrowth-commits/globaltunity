import { NextResponse } from 'next/server'
import { campaignCsv } from '@/lib/services/campaigns'
import { AppError } from '@/lib/errors'

export const dynamic = 'force-dynamic'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const csv = await campaignCsv(id)
    return new NextResponse(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="globetunity-campaign-${id}.csv"`, 'Cache-Control': 'private, no-store' } })
  } catch (e) {
    if (e instanceof AppError) return NextResponse.json({ error: e.code === 'UNAUTHENTICATED' ? 'Sign in required' : 'Not found' }, { status: e.code === 'UNAUTHENTICATED' ? 401 : 404 })
    throw e
  }
}
