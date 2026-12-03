// Integration: Google sign-in linking, email verification, deadline reminders, documents,
// session revocation. Real Prisma on a temp SQLite database; mailer and file store are in-memory.

import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import bcrypt from 'bcryptjs'
import type { PrismaClient } from '@prisma/client'
import type { Email, Mailer } from '@/lib/email/mailer'
import type { FileStore } from '@/lib/storage'

const DB = `file:./batch1-test-${process.pid}.db`
process.env.DATABASE_URL = DB

let prisma: PrismaClient
let oauth: typeof import('../oauth')
let verify: typeof import('../email-verification')
let reminders: typeof import('../reminders')
let docs: typeof import('../documents')
let account: typeof import('../account')

class MemoryMailer implements Mailer {
  readonly name = 'memory'
  sent: Email[] = []
  failNext = false
  async send(m: Email) {
    if (this.failNext) { this.failNext = false; throw new Error('provider down') }
    this.sent.push(m)
  }
}
class MemoryStore implements FileStore {
  readonly name = 'memory'
  files = new Map<string, { body: Uint8Array; contentType: string }>()
  async put(k: string, body: Uint8Array, contentType: string) { this.files.set(k, { body, contentType }) }
  async get(k: string) { return this.files.get(k) ?? null }
  async del(keys: string[]) { keys.forEach((k) => this.files.delete(k)) }
}
const mailer = new MemoryMailer()
const store = new MemoryStore()
let categoryId = ''

const user = async (email: string, extra: Record<string, unknown> = {}) =>
  (await prisma.user.create({ data: { email, password: await bcrypt.hash('pw-123456', 4), profile: { create: {} }, ...extra } })).id
const listing = async (slug: string, closingDate: Date | null) =>
  (await prisma.opportunity.create({ data: { slug, title: `Listing ${slug}`, providerName: 'P', categoryId, shortDescription: 's', fullDescription: 'f', applicationUrl: 'https://example.org/apply', closingDate } })).id

beforeAll(async () => {
  execSync('npx prisma db push --skip-generate --accept-data-loss', { env: { ...process.env, DATABASE_URL: DB }, stdio: 'ignore' })
  prisma = (await import('@/lib/db/client')).default
  ;(await import('@/lib/email/mailer')).setMailerForTests(mailer)
  ;(await import('@/lib/storage')).setFileStoreForTests(store)
  oauth = await import('../oauth')
  verify = await import('../email-verification')
  reminders = await import('../reminders')
  docs = await import('../documents')
  account = await import('../account')
  categoryId = (await prisma.opportunityCategory.create({ data: { slug: 'scholarships', name: 'Scholarships' } })).id
}, 60_000)

afterAll(async () => {
  await prisma?.$disconnect()
  for (const f of [`batch1-test-${process.pid}.db`, `batch1-test-${process.pid}.db-journal`]) rmSync(`prisma/${f}`, { force: true })
})

describe('Google sign-in', () => {
  it('refuses an email Google has not verified', async () => {
    expect(await oauth.resolveGoogleUser({ providerAccountId: 'g0', email: 'x@t.test', emailVerified: false })).toEqual({ ok: false, reason: 'google-unverified' })
  })

  it('creates a verified account, and finds it again by the Google id', async () => {
    const r = await oauth.resolveGoogleUser({ providerAccountId: 'g1', email: 'New@T.test', emailVerified: true, name: 'New' })
    expect(r.ok).toBe(true)
    const u = await prisma.user.findUniqueOrThrow({ where: { email: 'new@t.test' } })
    expect(u.emailVerified).not.toBeNull()
    expect(u.password).toBeNull()
    const again = await oauth.resolveGoogleUser({ providerAccountId: 'g1', email: 'changed@t.test', emailVerified: true })
    expect(again.ok && again.user.id).toBe(u.id)
  })

  it('linking to an unverified account removes its password and ends its sessions', async () => {
    const id = await user('squat@t.test')
    const r = await oauth.resolveGoogleUser({ providerAccountId: 'g2', email: 'squat@t.test', emailVerified: true })
    expect(r.ok).toBe(true)
    const u = await prisma.user.findUniqueOrThrow({ where: { id } })
    expect(u.password).toBeNull()
    expect(u.sessionVersion).toBe(1)
    expect(u.emailVerified).not.toBeNull()
  })

  it('linking to a verified account keeps its password', async () => {
    const id = await user('mine@t.test', { emailVerified: new Date() })
    await oauth.resolveGoogleUser({ providerAccountId: 'g3', email: 'mine@t.test', emailVerified: true })
    expect((await prisma.user.findUniqueOrThrow({ where: { id } })).password).not.toBeNull()
  })

  it('refuses accounts with two-factor sign-in, so Google cannot skip the second factor', async () => {
    await user('2fa@t.test', { emailVerified: new Date(), totpEnabledAt: new Date() })
    expect(await oauth.resolveGoogleUser({ providerAccountId: 'g4', email: '2fa@t.test', emailVerified: true })).toEqual({ ok: false, reason: 'use-password' })
    expect(await prisma.account.count({ where: { providerAccountId: 'g4' } })).toBe(0)
  })
})

describe('email verification', () => {
  it('sends a link; the token works once and only before it expires', async () => {
    const id = await user('verify@t.test')
    const T = new Date()
    expect(await verify.sendVerificationEmail(id, T)).toBe(true)
    const token = /token=([a-f0-9]{64})/.exec(mailer.sent.at(-1)!.text)![1]
    expect(await prisma.verificationToken.count({ where: { token } })).toBe(0) // stored hashed
    expect(await verify.verifyEmailToken('0'.repeat(64))).toBe('invalid')
    expect(await verify.verifyEmailToken(token)).toBe('verified')
    expect((await prisma.user.findUniqueOrThrow({ where: { id } })).emailVerified).not.toBeNull()
    expect(await verify.verifyEmailToken(token)).toBe('invalid')
    expect(await verify.sendVerificationEmail(id)).toBe(false) // already verified
  })

  it('a new link replaces the old one, and expired links fail', async () => {
    const id = await user('verify2@t.test')
    const past = new Date(Date.now() - 25 * 3600_000)
    await verify.sendVerificationEmail(id, past)
    const old = /token=([a-f0-9]{64})/.exec(mailer.sent.at(-1)!.text)![1]
    expect(await verify.verifyEmailToken(old)).toBe('invalid') // expired
    await verify.sendVerificationEmail(id)
    const a = /token=([a-f0-9]{64})/.exec(mailer.sent.at(-1)!.text)![1]
    await verify.sendVerificationEmail(id)
    expect(await verify.verifyEmailToken(a)).toBe('invalid') // replaced
  })
})

describe('deadline reminders', () => {
  const DAY = 86_400_000
  it('picks the right window', () => {
    const now = new Date('2026-12-02T03:00:00Z')
    const at = (d: number) => new Date(now.getTime() + d * DAY)
    expect(reminders.reminderKind(at(8), now)).toBeNull()
    expect(reminders.reminderKind(at(6), now)).toBe('WEEK')
    expect(reminders.reminderKind(at(1.5), now)).toBe('FINAL')
    expect(reminders.reminderKind(at(-0.1), now)).toBeNull()
  })

  it('emails verified, opted-in users once per window, never for submitted applications', async () => {
    const now = new Date('2026-12-02T03:00:00Z')
    const soon = await listing('soon', new Date(now.getTime() + 5 * DAY))
    const later = await listing('later', new Date(now.getTime() + 20 * DAY))
    const done = await listing('done', new Date(now.getTime() + 3 * DAY))
    const yes = await user('remind-yes@t.test', { emailVerified: now })
    const unverified = await user('remind-unverified@t.test')
    const optedOut = await user('remind-off@t.test', { emailVerified: now })
    await prisma.userProfile.update({ where: { userId: optedOut }, data: { emailReminders: false } })
    for (const u of [yes, unverified, optedOut]) {
      await prisma.savedOpportunity.create({ data: { userId: u, opportunityId: soon } })
      await prisma.savedOpportunity.create({ data: { userId: u, opportunityId: later } })
    }
    await prisma.application.create({ data: { userId: yes, opportunityId: done, status: 'APPLIED' } })

    const before = mailer.sent.length
    const run = await reminders.sendDeadlineReminders(now, mailer, { pauseMs: 0 })
    expect(run).toEqual({ users: 1, items: 1, failed: 0 })
    const mail = mailer.sent.slice(before)
    expect(mail.map((m) => m.to)).toEqual(['remind-yes@t.test'])
    expect(mail[0].text).toContain('Listing soon')
    expect(mail[0].text).not.toContain('Listing later')
    expect(mail[0].text).not.toContain('Listing done')

    expect((await reminders.sendDeadlineReminders(now, mailer, { pauseMs: 0 })).users).toBe(0) // same window: nothing new
    const final = await reminders.sendDeadlineReminders(new Date(now.getTime() + 3.5 * DAY), mailer, { pauseMs: 0 })
    expect(final.items).toBe(1) // the last-two-days reminder
  })

  it('a failed send is retried on the next run', async () => {
    const now = new Date('2026-12-10T03:00:00Z')
    const opp = await listing('retry', new Date(now.getTime() + 4 * DAY))
    const u = await user('remind-retry@t.test', { emailVerified: now })
    await prisma.savedOpportunity.create({ data: { userId: u, opportunityId: opp } })
    mailer.failNext = true
    expect((await reminders.sendDeadlineReminders(now, mailer, { pauseMs: 0 })).failed).toBe(1)
    expect((await reminders.sendDeadlineReminders(now, mailer, { pauseMs: 0 })).items).toBe(1)
  })

  it('does nothing without an email provider', async () => {
    expect(await reminders.sendDeadlineReminders(new Date(), null)).toMatchObject({ skipped: 'no-mailer' })
  })
})

describe('documents', () => {
  const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a])

  it('checks file type by content, not just the name', () => {
    expect(docs.checkFileType('cv.pdf', pdf)).toBe('application/pdf')
    expect(() => docs.checkFileType('cv.pdf', new Uint8Array([0x3c, 0x68, 0x74]))).toThrow("don't match")
    expect(() => docs.checkFileType('run.exe', pdf)).toThrow('Upload a PDF')
    expect(() => docs.checkFileType('notes.txt', new Uint8Array([0x61, 0x00]))).toThrow('binary')
    expect(docs.cleanFileName('../../etc/"pass"wd.pdf')).toBe('passwd.pdf')
  })

  it('only the owner can upload, list, open and delete', async () => {
    const owner = await user('doc-owner@t.test')
    const other = await user('doc-other@t.test')
    const appId = (await prisma.application.create({ data: { userId: owner, opportunityId: await listing('docs', null) } })).id

    await expect(docs.uploadDocument(other, appId, { name: 'cv.pdf', bytes: pdf })).rejects.toThrow('Application not found')
    const d = await docs.uploadDocument(owner, appId, { name: 'My CV.pdf', bytes: pdf })
    expect(store.files.size).toBe(1)
    expect(await docs.listDocuments(other, appId)).toEqual([])
    expect(await docs.openDocument(other, d.id)).toBeNull()
    expect((await docs.openDocument(owner, d.id))?.doc.name).toBe('My CV.pdf')
    await expect(docs.deleteDocument(other, d.id)).rejects.toThrow('not found')
    await docs.deleteDocument(owner, d.id)
    expect(store.files.size).toBe(0)
  })

  it('enforces size and count limits', async () => {
    const owner = await user('doc-limits@t.test')
    const appId = (await prisma.application.create({ data: { userId: owner, opportunityId: await listing('limits', null) } })).id
    const big = new Uint8Array(docs.MAX_BYTES + 1); big.set(pdf)
    await expect(docs.uploadDocument(owner, appId, { name: 'big.pdf', bytes: big })).rejects.toThrow('4 MB')
    for (let i = 0; i < docs.MAX_PER_APPLICATION; i++) await docs.uploadDocument(owner, appId, { name: `f${i}.pdf`, bytes: pdf })
    await expect(docs.uploadDocument(owner, appId, { name: 'one-more.pdf', bytes: pdf })).rejects.toThrow('up to 10')
    await docs.deleteStoredFiles({ userId: owner })
    expect([...store.files.keys()].some((k) => k.includes(owner))).toBe(false)
  })
})

describe('session revocation', () => {
  it('sign out everywhere and password changes bump the session version', async () => {
    const id = await user('sessions@t.test')
    await account.revokeAllSessions(id)
    await account.changePassword(id, 'pw-123456', 'new-pass-99')
    expect((await prisma.user.findUniqueOrThrow({ where: { id } })).sessionVersion).toBe(2)
    expect(await prisma.auditLog.count({ where: { entityId: id, action: 'SESSIONS_REVOKED' } })).toBe(1)
  })
})
