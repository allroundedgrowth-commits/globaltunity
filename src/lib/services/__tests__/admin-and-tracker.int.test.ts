// Integration: admin RBAC and audit (spec 10), tracker user scoping (spec 09), Radar counts.
// Only the session is faked; role checks, Prisma and all rules run for real on a temp database.

import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import type { PrismaClient } from '@prisma/client'

const DB = `file:./svc-test-${process.pid}.db`
process.env.DATABASE_URL = DB

const session: { user: { id: string; role: string; mfa: boolean } | null } = { user: null }
vi.mock('@/lib/auth/index', () => ({ auth: async () => (session.user ? { user: session.user } : null) }))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))
// Admin sessions default to having used a second factor; tests below override it.
const as = (id: string, role = 'USER', mfa = role !== 'USER') => { session.user = { id, role, mfa } }

let prisma: PrismaClient
let admin: typeof import('../admin')
let apps: typeof import('@/lib/applications/actions')
let radar: typeof import('../radar')
let profileDb: typeof import('@/lib/db/profile')
let subs: typeof import('../submissions')
const ids: Record<string, string> = {}

const record = (o: Record<string, unknown> = {}) => ({
  title: 'Test Fellowship', providerName: 'Test Org', category: 'fellowships', shortDescription: 'S', fullDescription: 'F',
  applicationUrl: 'https://test.example.org/apply', eligibleCountries: ['ALL'], applicationRequirements: 'CV, two references',
  ...o,
})

beforeAll(async () => {
  execSync('npx prisma db push --skip-generate --accept-data-loss', { env: { ...process.env, DATABASE_URL: DB }, stdio: 'ignore' })
  prisma = (await import('@/lib/db/client')).default
  admin = await import('../admin')
  apps = await import('@/lib/applications/actions')
  radar = await import('../radar')
  profileDb = await import('@/lib/db/profile')
  subs = await import('../submissions')
  await prisma.opportunityCategory.create({ data: { slug: 'fellowships', name: 'Fellowships' } })
  for (const [k, role] of [['alice', 'USER'], ['bob', 'USER'], ['ada', 'ADMIN'], ['sam', 'SUPER_ADMIN']] as const) {
    ids[k] = (await prisma.user.create({ data: { email: `${k}@t.test`, role, totpEnabledAt: role === 'USER' ? null : new Date(), profile: { create: { countryOfResidence: 'NG' } } } })).id
  }
}, 60_000)

afterAll(async () => {
  await prisma?.$disconnect()
  for (const f of [`svc-test-${process.pid}.db`, `svc-test-${process.pid}.db-journal`]) rmSync(`prisma/${f}`, { force: true })
})

describe('admin access control', () => {
  it('rejects anonymous users and ordinary users from every admin operation', async () => {
    const calls = [
      () => admin.createOpportunity(record()), () => admin.updateOpportunity('x', record()), () => admin.verifyOpportunity('x', {}),
      () => admin.archiveOpportunity('x'), () => admin.deleteOpportunity('x'), () => admin.runExpiry(), () => admin.listReports(),
      () => admin.resolveReport('x', 'RESOLVED', 'note'), () => admin.findDuplicates(), () => admin.qualityOverview(),
      () => admin.listOpportunitiesForAdmin({}), () => admin.listCategories(), () => admin.saveCategory(null, {}),
      () => admin.listUsers(), () => admin.setRole('x', 'ADMIN'),
    ]
    session.user = null
    for (const c of calls) await expect(c()).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })
    as(ids.alice)
    for (const c of calls) await expect(c()).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it('requires two-factor sign-in for admins (spec 13 R3.7)', async () => {
    as(ids.ada, 'ADMIN', false) // session created without a second factor
    await expect(admin.qualityOverview()).rejects.toMatchObject({ code: 'FORBIDDEN', message: /Two-factor/ })
    await prisma.user.update({ where: { id: ids.ada }, data: { totpEnabledAt: null } })
    as(ids.ada, 'ADMIN', true) // claim present but 2FA no longer enabled in the database
    await expect(admin.qualityOverview()).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await prisma.user.update({ where: { id: ids.ada }, data: { totpEnabledAt: new Date() } })
    await expect(admin.qualityOverview()).resolves.toBeTruthy()
  })

  it('checks the role in the database, not the session claim', async () => {
    as(ids.alice, 'SUPER_ADMIN') // forged or stale token
    await expect(admin.qualityOverview()).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it('only super admins manage roles, and the last one cannot be demoted', async () => {
    as(ids.ada, 'ADMIN')
    await expect(admin.setRole(ids.bob, 'ADMIN')).rejects.toMatchObject({ code: 'FORBIDDEN' })
    as(ids.sam, 'SUPER_ADMIN')
    await expect(admin.setRole(ids.sam, 'USER')).rejects.toMatchObject({ code: 'CONFLICT' })
    await admin.setRole(ids.bob, 'ADMIN')
    const promoted = await prisma.user.findUniqueOrThrow({ where: { id: ids.bob } })
    expect(promoted.role).toBe('ADMIN')
    expect(promoted.sessionVersion).toBe(1)
    await admin.setRole(ids.bob, 'USER')
    expect((await prisma.user.findUniqueOrThrow({ where: { id: ids.bob } })).sessionVersion).toBe(2)
  })
})

describe('admin opportunity lifecycle', () => {
  it('creates, verifies with audit, and resets verification when checked fields change', async () => {
    as(ids.ada, 'ADMIN')
    const c = await admin.createOpportunity(record())
    expect(c.ok).toBe(true)
    ids.opp = (c as { id: string }).id

    const bad = await admin.createOpportunity(record({ verificationStatus: 'VERIFIED' }))
    expect(bad.ok).toBe(false)

    await expect(admin.verifyOpportunity(ids.opp, { sourceUrl: 'https://test.example.org/rules' })).rejects.toMatchObject({ code: 'VALIDATION' })
    await admin.verifyOpportunity(ids.opp, { sourceUrl: 'https://test.example.org/rules', confirm: true })
    let row = await prisma.opportunity.findUniqueOrThrow({ where: { id: ids.opp } })
    expect(row).toMatchObject({ verificationStatus: 'VERIFIED', verifiedBy: ids.ada })
    expect(await prisma.auditLog.count({ where: { entityId: ids.opp, action: 'VERIFY', actorId: ids.ada } })).toBe(1)

    // Editing wording keeps VERIFIED; editing eligibility resets it.
    let u = await admin.updateOpportunity(ids.opp, record({ shortDescription: 'Reworded' }))
    expect(u).toMatchObject({ ok: true, reverify: false })
    u = await admin.updateOpportunity(ids.opp, record({ shortDescription: 'Reworded', eligibleCountries: ['NG', 'KE'] }))
    expect(u).toMatchObject({ ok: true, reverify: true })
    row = await prisma.opportunity.findUniqueOrThrow({ where: { id: ids.opp } })
    expect(row).toMatchObject({ verificationStatus: 'PENDING', lastVerifiedAt: null })
  })

  it('refuses to delete a listing users depend on, and archives it instead', async () => {
    as(ids.alice)
    await prisma.savedOpportunity.create({ data: { userId: ids.alice, opportunityId: ids.opp } })
    as(ids.ada, 'ADMIN')
    await expect(admin.deleteOpportunity(ids.opp)).rejects.toMatchObject({ code: 'CONFLICT' })
    await prisma.savedOpportunity.deleteMany({ where: { opportunityId: ids.opp } })
  })

  it('resolves reports with a note', async () => {
    const r = await prisma.opportunityReport.create({ data: { opportunityId: ids.opp, userId: ids.alice, type: 'DEADLINE', message: 'The deadline moved to March' } })
    as(ids.ada, 'ADMIN')
    await expect(admin.resolveReport(r.id, 'RESOLVED', '')).rejects.toMatchObject({ code: 'VALIDATION' })
    await admin.resolveReport(r.id, 'RESOLVED', 'Updated deadline from source')
    expect((await prisma.opportunityReport.findUniqueOrThrow({ where: { id: r.id } })).status).toBe('RESOLVED')
  })
})

describe('application tracker scoping', () => {
  it('seeds a checklist, and another user can neither read nor change it', async () => {
    as(ids.alice)
    const s = await apps.startApplicationAction(ids.opp)
    expect(s.ok).toBe(true)
    const appId = (s as { id: string }).id
    const row = await prisma.application.findUniqueOrThrow({ where: { id: appId } })
    expect(JSON.parse(row.checklistJson!).map((i: { label: string }) => i.label)).toEqual(['CV', 'Two references', 'Submit on the official site'])

    // Starting again returns the same application.
    expect(await apps.startApplicationAction(ids.opp)).toEqual({ ok: true, id: appId })

    as(ids.bob)
    expect(await apps.updateStatusAction(appId, 'APPLIED')).toMatchObject({ ok: false })
    expect(await apps.saveDetailsAction(appId, { notes: 'x', deadline: '', submittedAt: '', decisionAt: '' })).toMatchObject({ ok: false })
    expect(await apps.saveChecklistAction(appId, [])).toMatchObject({ ok: false })
    expect(await apps.deleteApplicationAction(appId)).toMatchObject({ ok: false })
    expect((await prisma.application.findUniqueOrThrow({ where: { id: appId } })).status).toBe('PREPARING')

    as(ids.alice)
    expect(await apps.updateStatusAction(appId, 'APPLIED')).toEqual({ ok: true })
    expect((await prisma.application.findUniqueOrThrow({ where: { id: appId } })).submittedAt).not.toBeNull()
  })
})

describe('Radar', () => {
  it('counts only real records and treats "new" relative to the previous visit', async () => {
    const now = new Date()
    await prisma.userProfile.update({ where: { userId: ids.bob }, data: { lastSeenAt: null, previousSeenAt: null } })
    await profileDb.touchVisit(ids.bob, now)
    let p = (await profileDb.getProfile(ids.bob))!
    let r = await radar.getRadar(ids.bob, p, now)
    expect(r.since).toBeNull() // first visit: nothing is "new" yet
    expect(r.counts).toMatchObject({ newMatches: 0, saved: 0, activeApplications: 0 })

    // A listing added after Bob's visit counts as new on his next visit.
    as(ids.ada, 'ADMIN')
    const later = await admin.createOpportunity(record({ title: 'Brand New Award', applicationUrl: 'https://new.example.org', fundingType: 'FULLY_FUNDED', isFullyFunded: true }))
    expect(later.ok).toBe(true)
    const next = new Date(now.getTime() + 60 * 60 * 1000)
    await profileDb.touchVisit(ids.bob, next)
    p = (await profileDb.getProfile(ids.bob))!
    r = await radar.getRadar(ids.bob, p, next)
    expect(r.counts.newMatches).toBe(1)
    expect(r.counts.newFullyFunded).toBe(1)

    // Reloading within the same visit does not reset "new".
    await profileDb.touchVisit(ids.bob, new Date(next.getTime() + 60_000))
    p = (await profileDb.getProfile(ids.bob))!
    expect((await radar.getRadar(ids.bob, p, next)).counts.newMatches).toBe(1)
  })
})

describe('submissions', () => {
  it('stores a valid proposal privately, strips admin-only fields, and publishes only on approval', async () => {
    as(ids.alice)
    const bad = await subs.submitOpportunity({ ...record({ title: 'Proposed Grant' }), applicationUrl: 'http://insecure' }, {})
    expect(bad.ok).toBe(false)
    const ok = await subs.submitOpportunity({ ...record({ title: 'Proposed Grant', applicationUrl: 'https://grant.example.org' }), verificationStatus: 'PENDING', isFeatured: true }, { submitterRole: 'programme staff' })
    expect(ok.ok).toBe(true)
    expect(await prisma.opportunity.count({ where: { title: 'Proposed Grant' } })).toBe(0)

    await expect(subs.listSubmissions()).rejects.toMatchObject({ code: 'FORBIDDEN' })
    as(ids.ada, 'ADMIN')
    const [s] = await subs.listSubmissions()
    expect(s.payload).toMatchObject({ verificationStatus: 'UNVERIFIED', isFeatured: false })

    const { opportunityId } = await subs.reviewSubmission(s.id, 'APPROVED', 'Matches the provider page')
    const o = await prisma.opportunity.findUniqueOrThrow({ where: { id: opportunityId! } })
    expect(o).toMatchObject({ title: 'Proposed Grant', verificationStatus: 'UNVERIFIED', isFeatured: false })
    await expect(subs.reviewSubmission(s.id, 'REJECTED', 'again')).rejects.toMatchObject({ code: 'CONFLICT' })
  })
})
