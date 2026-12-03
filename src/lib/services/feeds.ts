// Feed sources and their review queue (admin only). The daily job refreshes enabled feeds.

import { z } from 'zod'
import prisma from '@/lib/db/client'
import { requireAdmin } from '@/lib/auth/guards'
import { AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { safeFetch } from '@/lib/ingest/safe-fetch'
import { checkFeedUrl, fetchFeed, parseFeed } from '@/lib/ingest/feeds'

const feedInput = z.object({
  name: z.string().trim().min(2, 'Name the feed').max(100),
  url: z.string().trim().max(500),
  categorySlug: z.string().trim().max(60).optional().transform((s) => s || null),
  permission: z.string().trim().min(10, 'Say how reuse of this feed is allowed (at least 10 characters)').max(500),
})

const audit = (actorId: string | null, action: string, entityId: string, diff?: unknown) =>
  prisma.auditLog.create({ data: { actorId, action, entity: 'FeedSource', entityId, diff: diff === undefined ? null : JSON.stringify(diff) } })

export async function addFeed(raw: unknown) {
  const admin = await requireAdmin()
  const p = feedInput.safeParse(raw)
  if (!p.success) throw new AppError('VALIDATION', p.error.issues[0].message)
  let url: string
  try {
    url = checkFeedUrl(p.data.url).toString()
  } catch (e) {
    throw new AppError('VALIDATION', (e as Error).message)
  }
  if (await prisma.feedSource.findUnique({ where: { url }, select: { id: true } })) throw new AppError('CONFLICT', 'This feed is already added')
  const f = await prisma.feedSource.create({ data: { ...p.data, url, addedBy: admin.id }, select: { id: true } })
  await audit(admin.id, 'FEED_ADDED', f.id, { url, permission: p.data.permission })
  return f
}

/** Fetches one feed and queues items it has not seen. Returns how many are new. */
export async function refreshFeed(id: string, http: typeof fetch = safeFetch, now = new Date()) {
  const f = await prisma.feedSource.findUnique({ where: { id } })
  if (!f) throw new AppError('NOT_FOUND', 'Feed not found')
  try {
    const items = parseFeed(await fetchFeed(f.url, http))
    const seen = new Set((await prisma.feedItem.findMany({ where: { sourceId: id, guid: { in: items.map((i) => i.guid) } }, select: { guid: true } })).map((i) => i.guid))
    const fresh = items.filter((i) => !seen.has(i.guid))
    for (const i of fresh) {
      await prisma.feedItem.create({ data: { sourceId: id, ...i } }).catch(() => undefined) // a parallel refresh may have added it
    }
    await prisma.feedSource.update({ where: { id }, data: { lastFetchedAt: now, lastError: null } })
    return { added: fresh.length }
  } catch (e) {
    const message = e instanceof Error ? e.message.slice(0, 300) : 'Unknown error'
    await prisma.feedSource.update({ where: { id }, data: { lastFetchedAt: now, lastError: message } })
    return { added: 0, error: message }
  }
}

export async function refreshFeedAsAdmin(id: string) {
  await requireAdmin()
  return refreshFeed(id)
}

/** Daily job: refresh every enabled feed, one at a time. */
export async function refreshAllFeeds(http: typeof fetch = safeFetch) {
  const feeds = await prisma.feedSource.findMany({ where: { enabled: true }, select: { id: true }, take: 50 })
  let added = 0, failed = 0
  for (const f of feeds) {
    const r = await refreshFeed(f.id, http)
    added += r.added
    if (r.error) failed++
  }
  if (failed) logger.warn('some feeds failed to refresh', { failed })
  return { feeds: feeds.length, added, failed }
}

export async function listFeeds() {
  await requireAdmin()
  return prisma.feedSource.findMany({ orderBy: { createdAt: 'asc' }, include: { _count: { select: { items: { where: { status: 'NEW' } } } } } })
}

export async function feedQueue(take = 100) {
  await requireAdmin()
  return prisma.feedItem.findMany({ where: { status: 'NEW', source: { enabled: true } }, orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }], take, include: { source: { select: { name: true } } } })
}

export async function setFeedItemStatus(id: string, status: 'USED' | 'DISMISSED' | 'NEW') {
  const admin = await requireAdmin()
  await prisma.feedItem.update({ where: { id }, data: { status } })
  await audit(admin.id, `FEED_ITEM_${status}`, id)
}

export async function setFeedEnabled(id: string, enabled: boolean) {
  const admin = await requireAdmin()
  await prisma.feedSource.update({ where: { id }, data: { enabled } })
  await audit(admin.id, enabled ? 'FEED_ENABLED' : 'FEED_DISABLED', id)
}

export async function deleteFeed(id: string) {
  const admin = await requireAdmin()
  await prisma.feedSource.delete({ where: { id } })
  await audit(admin.id, 'FEED_DELETED', id)
}

/** Starting values for the admin "add opportunity" form. Only what the feed states; nothing is inferred. */
export async function feedItemDraft(id: string) {
  await requireAdmin()
  const i = await prisma.feedItem.findUnique({ where: { id }, include: { source: { select: { name: true, categorySlug: true } } } })
  if (!i) return null
  return {
    item: { id: i.id, title: i.title, link: i.link, source: i.source.name },
    form: {
      title: i.title,
      applicationUrl: i.link,
      officialUrl: i.link,
      shortDescription: (i.summary ?? '').slice(0, 400),
      category: i.source.categorySlug ?? '',
      sourceNotes: `Found in the ${i.source.name} feed. Check every field against the official page before saving.`,
    },
  }
}
