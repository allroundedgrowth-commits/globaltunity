'use server'

import { revalidatePath } from 'next/cache'
import { AppError } from '@/lib/errors'
import { rateLimit } from '@/lib/rate-limit'
import { requireAdmin } from '@/lib/auth/guards'
import { checkLinksAsAdmin, markStillCorrect } from '@/lib/services/curation'

type R = { ok: true; message: string } | { ok: false; error: string }

export async function markStillCorrectAction(id: unknown, raw: unknown): Promise<R> {
  try {
    // No revalidatePath: it would refresh the desk and remove the item with its confirmation.
    // The desk renders fresh on every load (force-dynamic).
    const r = await markStillCorrect(id, raw)
    return { ok: true, message: r.renewedVerification ? 'Re-checked. Verification renewed for today.' : 'Re-checked. Still awaiting verification.' }
  } catch (e) {
    if (e instanceof AppError) return { ok: false, error: e.message }
    throw e
  }
}

export async function checkLinksAction(): Promise<R> {
  try {
    const admin = await requireAdmin()
    if (!(await rateLimit(`links:${admin.id}`, 6, 60 * 60 * 1000)).ok) return { ok: false, error: 'Link checks are limited to 6 an hour. The daily job also checks them.' }
    const t = await checkLinksAsAdmin()
    revalidatePath('/admin')
    return { ok: true, message: `Checked ${t.checked} listings: ${t.ok} fine, ${t.broken} broken, ${t.unsure} could not be confirmed.` }
  } catch (e) {
    if (e instanceof AppError) return { ok: false, error: e.message }
    throw e
  }
}
