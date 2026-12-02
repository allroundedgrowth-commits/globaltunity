'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { requireUser } from '@/lib/auth/guards'
import prisma from '@/lib/db/client'
import { toggleSaveOpportunity } from '@/lib/db/opportunities'

const id = z.string().min(1).max(40)

export async function toggleSaveAction(opportunityId: string): Promise<{ ok: true; saved: boolean } | { ok: false; error: string }> {
  const user = await requireUser()
  const parsed = id.safeParse(opportunityId)
  if (!parsed.success) return { ok: false, error: 'Invalid opportunity' }

  const exists = await prisma.opportunity.findFirst({ where: { id: parsed.data, status: 'ACTIVE' }, select: { id: true } })
  if (!exists) return { ok: false, error: 'This opportunity is no longer available' }

  const { saved } = await toggleSaveOpportunity(user.id, parsed.data)
  revalidatePath('/dashboard')
  return { ok: true, saved }
}
