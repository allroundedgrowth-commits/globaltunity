import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import type { PrismaClient } from '@prisma/client'

const DB = `file:./feeds-test-${process.pid}.db`
process.env.DATABASE_URL = DB

const session: { user: { id: string; role: string; mfa: boolean } | null } = { user: null }
vi.mock('@/lib/auth/index', () => ({ auth: async () => (session.user ? { user: session.user } : null) }))

let prisma: PrismaClient
let feeds: typeof import('../feeds')
let adminId = ''

const rss = (n: number) => `<rss><channel>${Array.from({ length: n }, (_, i) => `<item><title>Item ${i}</title><link>https://example.org/${i}</link><guid>g${i}</guid></item>`).join('')}</channel></rss>`

beforeAll(async () => {
  execSync('npx prisma db push --skip-generate --accept-data-loss', { env: { ...process.env, DATABASE_URL: DB }, stdio: 'ignore' })
  prisma = (await import('@/lib/db/client')).default
  feeds = await import('../feeds')
  adminId = (await prisma.user.create({ data: { email: 'feeds-admin@t.test', role: 'ADMIN', totpEnabledAt: new Date() } })).id
  await prisma.user.create({ data: { email: 'feeds-user@t.test' } })
}, 60_000)

afterAll(async () => {
  await prisma?.$disconnect()
  for (const f of [`feeds-test-${process.pid}.db`, `feeds-test-${process.pid}.db-journal`]) rmSync(`prisma/${f}`, { force: true })
})

describe('feeds', () => {
  it('only admins add feeds, and a reuse permission is required', async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'feeds-user@t.test' } })
    session.user = { id: user.id, role: 'USER', mfa: false }
    await expect(feeds.addFeed({ name: 'Example', url: 'https://example.org/feed', permission: 'Syndication feed' })).rejects.toThrow()
    session.user = { id: adminId, role: 'ADMIN', mfa: true }
    await expect(feeds.addFeed({ name: 'Example', url: 'https://example.org/feed', permission: 'ok' })).rejects.toThrow('at least 10')
    await expect(feeds.addFeed({ name: 'Example', url: 'https://10.0.0.1/feed', permission: 'Syndication feed' })).rejects.toThrow('IP address')
  })

  it('queues new items once, records fetch errors, and drafts only what the feed states', async () => {
    session.user = { id: adminId, role: 'ADMIN', mfa: true }
    const f = await feeds.addFeed({ name: 'Grants feed', url: 'https://example.org/grants.xml', categorySlug: 'research-grants', permission: 'Published for syndication on the provider site' })
    let body = rss(2)
    const http = (async () => new Response(body)) as unknown as typeof fetch
    expect(await feeds.refreshFeed(f.id, http)).toEqual({ added: 2 })
    body = rss(3)
    expect(await feeds.refreshFeed(f.id, http)).toEqual({ added: 1 })
    expect(await prisma.feedItem.count({ where: { sourceId: f.id } })).toBe(3)

    const broken = (async () => new Response('nope', { status: 500 })) as unknown as typeof fetch
    expect((await feeds.refreshFeed(f.id, broken)).error).toContain('HTTP 500')
    expect((await prisma.feedSource.findUniqueOrThrow({ where: { id: f.id } })).lastError).toContain('HTTP 500')

    const item = await prisma.feedItem.findFirstOrThrow({ where: { guid: 'g0' } })
    const draft = await feeds.feedItemDraft(item.id)
    expect(draft?.form).toMatchObject({ title: 'Item 0', applicationUrl: 'https://example.org/0', category: 'research-grants' })
    expect(Object.keys(draft!.form)).not.toContain('closingDate')
    await feeds.setFeedItemStatus(item.id, 'USED')
    expect((await feeds.feedQueue()).map((i) => i.guid)).not.toContain('g0')
  })
})
