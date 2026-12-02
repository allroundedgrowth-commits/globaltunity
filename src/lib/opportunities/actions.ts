'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { requireUser } from '@/lib/auth/guards'
import prisma from '@/lib/db/client'
import { recordView, toggleSaveOpportunity } from '@/lib/db/opportunities'
import { entitlementsFor } from '@/lib/entitlements'
import { rateLimit } from '@/lib/rate-limit'

const id = z.string().min(1).max(40)

export async function toggleSaveAction(opportunityId: string): Promise<{ ok: true; saved: boolean } | { ok: false; error: string }> {
  const user = await requireUser()
  const parsed = id.safeParse(opportunityId)
  if (!parsed.success) return { ok: false, error: 'Invalid opportunity' }

  const exists = await prisma.opportunity.findFirst({ where: { id: parsed.data, status: 'ACTIVE' }, select: { id: true } })
  if (!exists) return { ok: false, error: 'This opportunity is no longer available' }

  const already = await prisma.savedOpportunity.findUnique({ where: { userId_opportunityId: { userId: user.id, opportunityId: parsed.data } }, select: { id: true } })
  if (!already) {
    const [count, u] = await Promise.all([
      prisma.savedOpportunity.count({ where: { userId: user.id } }),
      prisma.user.findUnique({ where: { id: user.id }, select: { plan: true } }),
    ])
    const limit = entitlementsFor(u?.plan).savedLimit
    if (count >= limit) return { ok: false, error: `You can save up to ${limit} opportunities on your plan. Remove one to save this.` }
  }

  const { saved } = await toggleSaveOpportunity(user.id, parsed.data)
  revalidatePath('/dashboard')
  return { ok: true, saved }
}

/** Records a view for "recently viewed". Called after the page renders, so reads stay read-only. */
export async function recordViewAction(opportunityId: string) {
  const user = await requireUser().catch(() => null)
  if (!user || !id.safeParse(opportunityId).success) return
  const exists = await prisma.opportunity.findUnique({ where: { id: opportunityId }, select: { id: true } })
  if (!exists) return
  // Best effort: the listing or account may be removed between render and this call.
  await Promise.all([
    recordView(user.id, opportunityId).catch(() => undefined),
    prisma.opportunity.updateMany({ where: { id: opportunityId }, data: { viewCount: { increment: 1 } } }),
  ])
}

const reportSchema = z.object({
  type: z.enum(['DEADLINE', 'ELIGIBILITY', 'LINK', 'FUNDING', 'OTHER']),
  message: z.string().trim().min(10, 'Add a few words about what is wrong').max(1000),
})

export async function reportInaccuracyAction(opportunityId: string, raw: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireUser()
  const parsed = reportSchema.safeParse(raw)
  if (!id.safeParse(opportunityId).success || !parsed.success) return { ok: false, error: parsed.success ? 'Invalid listing' : parsed.error.issues[0].message }
  if (!(await rateLimit(`report:${user.id}`, 10, 24 * 60 * 60 * 1000)).ok) return { ok: false, error: 'You have sent many reports today. Try again tomorrow.' }
  const exists = await prisma.opportunity.findUnique({ where: { id: opportunityId }, select: { id: true } })
  if (!exists) return { ok: false, error: 'Listing not found' }
  await prisma.opportunityReport.create({ data: { opportunityId, userId: user.id, ...parsed.data } })
  return { ok: true }
}
