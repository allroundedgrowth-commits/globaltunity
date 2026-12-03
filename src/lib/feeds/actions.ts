'use server'

import { revalidatePath } from 'next/cache'
import { AppError } from '@/lib/errors'
import * as feeds from '@/lib/services/feeds'

type R = { ok: true; message?: string } | { ok: false; error: string }
async function wrap(fn: () => Promise<string | void>): Promise<R> {
  try {
    const message = (await fn()) ?? undefined
    revalidatePath('/admin/feeds')
    return { ok: true, message }
  } catch (e) {
    if (e instanceof AppError) return { ok: false, error: e.message }
    throw e
  }
}

export const addFeedAction = async (raw: unknown) => wrap(async () => { const f = await feeds.addFeed(raw); const r = await feeds.refreshFeed(f.id); return r.error ? `Added, but the first fetch failed: ${r.error}` : `Added. ${r.added} new items.` })
export const refreshFeedAction = async (id: string) => wrap(async () => { const r = await feeds.refreshFeedAsAdmin(id); return r.error ? `Fetch failed: ${r.error}` : `${r.added} new items.` })
export const setFeedEnabledAction = async (id: string, on: boolean) => wrap(() => feeds.setFeedEnabled(id, on))
export const deleteFeedAction = async (id: string) => wrap(() => feeds.deleteFeed(id))
export const setFeedItemStatusAction = async (id: string, status: 'USED' | 'DISMISSED') => wrap(() => feeds.setFeedItemStatus(id, status))
