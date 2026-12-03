// Integration: curation desk (spec 14). Only the session is faked; Prisma and all rules run for real.

import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import type { PrismaClient } from '@prisma/client'

const DB = `file:./curation-test-${process.pid}.db`
process.env.DATABASE_URL = DB

const session: { user: { id: string; role: string; mfa: boolean } | null } = { user: null }
vi.mock('@/lib/auth/index', () => ({ auth: async () => (session.user ? { user: session.user } : null) }))

let prisma: PrismaClient
let cur: typeof import('../curation')
let adminId = ''
let userId = ''
let categoryId = ''
const DAY = 86_400_000
const NOW = new Date('2026-12-03T12:00:00Z')
const at = (days: number) => new Date(NOW.getTime() + days * DAY)

async function listing(slug: string, data: Record<string, unknown> = {}) {
  return (await prisma.opportunity.create({
    data: { slug, title: `L ${slug}`, providerName: 'P', categoryId, shortDescription: 's', fullDescription: 'f', applicationUrl: `https://example.org/${slug}`, sourceUrl: `https://example.org/${slug}/source`, sourceCheckedAt: at(-1), verificationStatus: 'VERIFIED', ...data },
  })).id
}

beforeAll(async () => {
  execSync('npx prisma db push --skip-generate --accept-data-loss', { env: { ...process.env, DATABASE_URL: DB }, stdio: 'ignore' })
  prisma = (await import('@/lib/db/client')).default
  cur = await import('../curation')
  adminId = (await prisma.user.create({ data: { email: 'cur-admin@t.test', role: 'ADMIN', totpEnabledAt: new Date() } })).id
  userId = (await prisma.user.create({ data: { email: 'cur-user@t.test' } })).id
  categoryId = (await prisma.opportunityCategory.create({ data: { slug: 'scholarships', name: 'Scholarships' } })).id
  await prisma.opportunityCategory.create({ data: { slug: 'hackathons', name: 'Hackathons' } })
}, 60_000)

afterAll(async () => {
  await prisma?.$disconnect()
  for (const f of [`curation-test-${process.pid}.db`, `curation-test-${process.pid}.db-journal`]) rmSync(`prisma/${f}`, { force: true })
})

describe('curation desk', () => {
  it('refuses anyone who is not an admin with two-factor sign-in', async () => {
    session.user = null
    await expect(cur.curationQueues(NOW)).rejects.toThrow()
    session.user = { id: userId, role: 'USER', mfa: false }
    await expect(cur.curationQueues(NOW)).rejects.toThrow()
    await expect(cur.markStillCorrect('x', { confirm: true })).rejects.toThrow()
    await expect(cur.demandAndCoverage(NOW)).rejects.toThrow()
    await expect(cur.checkLinksAsAdmin()).rejects.toThrow()
    session.user = { id: adminId, role: 'ADMIN', mfa: false } // admin without a second factor this session
    await expect(cur.curationQueues(NOW)).rejects.toThrow()
  })

  it('puts listings in the right queues with reasons, most wanted first', async () => {
    session.user = { id: adminId, role: 'ADMIN', mfa: true }
    const quiet = await listing('quiet', { verificationStatus: 'PENDING' })
    const popular = await listing('popular', { verificationStatus: 'UNVERIFIED', closingDate: at(30) })
    await prisma.savedOpportunity.create({ data: { userId, opportunityId: popular } })
    await prisma.application.create({ data: { userId, opportunityId: popular } })
    await listing('stale', { sourceCheckedAt: at(-45) })
    await listing('never-read', { sourceCheckedAt: null })
    await listing('opened', { applicationCycle: 'CLOSED', openingDate: at(-2) })
    await listing('opens-later', { applicationCycle: 'CLOSED', openingDate: at(60) })
    await listing('closing', { closingDate: at(5), verificationStatus: 'PENDING' })
    await listing('broken', { linkStatus: 'BROKEN', linkNote: 'Application link: Page not found (HTTP 404)' })
    await listing('archived-stale', { status: 'ARCHIVED', sourceCheckedAt: at(-200) })

    const q = await cur.curationQueues(NOW)
    expect(q.firstCheck.items.map((i) => i.slug)).toEqual(['popular', 'closing', 'quiet'])
    expect(q.firstCheck.items[0].reason).toContain('1 saved, 1 tracking')
    expect(q.recheck.items.map((i) => i.slug)).toEqual(['never-read', 'stale'])
    expect(q.recheck.items[1].reason).toBe('Official page last read 45 days ago')
    expect(q.opened.items.map((i) => i.slug)).toEqual(['opened'])
    expect(q.closingSoon.items[0]).toMatchObject({ slug: 'closing', reason: expect.stringContaining('not verified yet') })
    expect(q.brokenLinks.items[0].reason).toContain('HTTP 404')
    expect(q.firstCheck.items[0].checkUrl).toBe('https://example.org/popular/source')
    expect(JSON.stringify(q)).not.toContain('archived-stale')
  })

  it('"Still correct" needs confirmation and changes only the check dates, with an audit entry', async () => {
    session.user = { id: adminId, role: 'ADMIN', mfa: true }
    const id = (await prisma.opportunity.findUniqueOrThrow({ where: { slug: 'stale' } })).id
    const before = await prisma.opportunity.findUniqueOrThrow({ where: { id } })
    await expect(cur.markStillCorrect(id, {})).rejects.toThrow('Tick the box')
    expect(await cur.markStillCorrect(id, { confirm: true }, NOW)).toEqual({ renewedVerification: true })
    const after = await prisma.opportunity.findUniqueOrThrow({ where: { id } })
    expect(after.sourceCheckedAt?.getTime()).toBe(NOW.getTime())
    expect(after.lastVerifiedAt?.getTime()).toBe(NOW.getTime())
    // Everything else is unchanged, including who originally verified it (spec 14 R2.2).
    const { sourceCheckedAt: _a, lastVerifiedAt: _b, updatedAt: _d, ...restAfter } = after
    const { sourceCheckedAt: _e, lastVerifiedAt: _f, updatedAt: _h, ...restBefore } = before
    expect(restAfter).toEqual(restBefore)
    const entry = await prisma.auditLog.findFirstOrThrow({ where: { entityId: id, action: 'RECHECK', actorId: adminId } })
    expect(JSON.parse(entry.diff!)).toMatchObject({ unchanged: true, sourceUrl: 'https://example.org/stale/source' })
    await expect(cur.markStillCorrect(42, { confirm: true })).rejects.toThrow('not found')

    // An unverified listing stays unverified.
    const pending = (await prisma.opportunity.findUniqueOrThrow({ where: { slug: 'quiet' } })).id
    expect(await cur.markStillCorrect(pending, { confirm: true }, NOW)).toEqual({ renewedVerification: false })
    expect((await prisma.opportunity.findUniqueOrThrow({ where: { id: pending } })).verificationStatus).toBe('PENDING')
    // Listings without any source page cannot be re-checked this way.
    const noSource = await listing('no-source', { sourceUrl: null })
    await prisma.opportunity.update({ where: { id: noSource }, data: { officialUrl: null } })
    await expect(cur.markStillCorrect(noSource, { confirm: true })).rejects.toThrow('no source page')
  })

  it('link checks record results, oldest checked first', async () => {
    const http = (async (u: URL | string) => new Response(null, { status: String(u).includes('broken') ? 404 : 200 })) as unknown as typeof fetch
    const t = await cur.checkLinks({ limit: 100, http, now: NOW, concurrency: 3 })
    expect(t.checked).toBe(await prisma.opportunity.count({ where: { status: 'ACTIVE' } }))
    expect(t.broken).toBe(1)
    const b = await prisma.opportunity.findUniqueOrThrow({ where: { slug: 'broken' } })
    expect(b).toMatchObject({ linkStatus: 'BROKEN', linkNote: expect.stringContaining('HTTP 404') })
    expect(b.linkCheckedAt?.getTime()).toBe(NOW.getTime())
  })

  it('counts no-result searches without personal data, and prunes old ones', async () => {
    expect(cur.normaliseMiss('  Data   Science  PhD ')).toBe('data science phd')
    expect(cur.normaliseMiss('me@example.com')).toBeNull()
    expect(cur.normaliseMiss('+254 712 345 678')).toBeNull()
    expect(cur.normaliseMiss('a')).toBeNull()
    await cur.recordSearchMiss('Data Science PhD', at(-1))
    await cur.recordSearchMiss('data  science phd', NOW)
    await cur.recordSearchMiss('Old Thing', at(-100))
    await cur.recordSearchMiss('jane@example.com', NOW)
    expect(await prisma.searchMiss.findUnique({ where: { query: 'data science phd' } })).toMatchObject({ count: 2 })
    expect(await prisma.searchMiss.count({ where: { query: { contains: '@' } } })).toBe(0)
    session.user = { id: adminId, role: 'ADMIN', mfa: true }
    const d = await cur.demandAndCoverage(NOW)
    expect(d.misses.map((m) => m.query)).toEqual(['data science phd'])
    expect(d.topDemand[0]).toMatchObject({ title: 'L popular', tracking: 1, saved: 1 })
    expect(d.coverage.find((c) => c.slug === 'hackathons')).toEqual({ name: 'Hackathons', slug: 'hackathons', active: 0, verified: 0 })
    expect(await cur.pruneSearchMisses(NOW)).toBe(1)
  })

  it('reports the week of curator work, counting listing actions only once', async () => {
    session.user = { id: adminId, role: 'ADMIN', mfa: true }
    const opp = (await prisma.opportunity.findUniqueOrThrow({ where: { slug: 'quiet' } })).id
    // An approved submission writes both of these; it is one listing added.
    await prisma.auditLog.create({ data: { actorId: adminId, action: 'IMPORT_CREATE', entity: 'Opportunity', entityId: opp } })
    await prisma.auditLog.create({ data: { actorId: adminId, action: 'SUBMISSION_APPROVED', entity: 'OpportunitySubmission', entityId: 'sub1' } })
    // Category edits are not listing edits.
    await prisma.auditLog.create({ data: { actorId: adminId, action: 'UPDATE', entity: 'OpportunityCategory', entityId: 'cat1' } })
    await prisma.auditLog.create({ data: { actorId: adminId, action: 'RECHECK', entity: 'Opportunity', entityId: opp } })
    const w = await cur.recentWork(new Date())
    expect(w.week).toMatchObject({ rechecked: 3, added: 1, edited: 0 })
    expect(w.latest[0]).toMatchObject({ action: 'RECHECK', by: 'cur-admin@t.test', title: 'L quiet' })
  })
})
