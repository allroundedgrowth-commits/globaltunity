import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import bcrypt from 'bcryptjs'
import type { PrismaClient } from '@prisma/client'

const DB = `file:./seed-admin-test-${process.pid}.db`
process.env.DATABASE_URL = DB

let prisma: PrismaClient
let seed: typeof import('../seed-admin')
const base = { name: 'Admin', profile: { onboardingComplete: true }, bcryptRounds: 4 }

beforeAll(async () => {
  execSync('npx prisma db push --skip-generate --accept-data-loss', { env: { ...process.env, DATABASE_URL: DB }, stdio: 'ignore' })
  prisma = (await import('@/lib/db/client')).default
  seed = await import('../seed-admin')
}, 60_000)

afterAll(async () => {
  await prisma?.$disconnect()
  for (const f of [`seed-admin-test-${process.pid}.db`, `seed-admin-test-${process.pid}.db-journal`]) rmSync(`prisma/${f}`, { force: true })
})

const user = (email: string) => prisma.user.findUniqueOrThrow({ where: { email } })

describe('seedAdmin', () => {
  it('stores the email trimmed and lower case so the login form can find it', async () => {
    expect(await seed.seedAdmin(prisma, { ...base, email: '  Owner.One@Example.COM ', password: 'first-password-1', reset: false })).toBe('created')
    const u = await user('owner.one@example.com')
    expect(u.role).toBe('SUPER_ADMIN')
    expect(await bcrypt.compare('first-password-1', u.password!)).toBe(true)
  })

  it('leaves an existing account alone without reset', async () => {
    await prisma.user.create({ data: { email: 'owner2@example.com', password: await bcrypt.hash('own-password-1', 4) } })
    expect(await seed.seedAdmin(prisma, { ...base, email: 'owner2@example.com', password: 'seed-password-1', reset: false })).toBe('unchanged')
    const u = await user('owner2@example.com')
    expect(u.role).toBe('USER')
    expect(await bcrypt.compare('own-password-1', u.password!)).toBe(true)
  })

  it('with reset, sets the password and role, signs out old sessions, keeps two-factor and audit-logs it', async () => {
    const enrolled = new Date('2026-12-01T00:00:00Z')
    const { id } = await prisma.user.create({
      data: { email: 'owner3@example.com', password: await bcrypt.hash('forgotten-pass', 4), totpSecret: 'sealed', totpEnabledAt: enrolled },
    })
    expect(await seed.seedAdmin(prisma, { ...base, email: 'Owner3@example.com', password: 'seed-password-1', reset: true })).toBe('reset')
    const u = await user('owner3@example.com')
    expect(u.role).toBe('SUPER_ADMIN')
    expect(u.sessionVersion).toBe(1)
    expect(await bcrypt.compare('seed-password-1', u.password!)).toBe(true)
    expect(u.totpSecret).toBe('sealed')
    expect(u.totpEnabledAt).toEqual(enrolled)
    const log = await prisma.auditLog.findFirstOrThrow({ where: { entityId: id, action: 'ADMIN_RESET_BY_SEED' } })
    expect(log.diff).not.toContain('seed-password-1')
  })
})
