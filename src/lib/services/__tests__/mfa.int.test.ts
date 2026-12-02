import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import bcrypt from 'bcryptjs'
import type { PrismaClient } from '@prisma/client'
import { codeAt, stepOf } from '@/lib/auth/totp'

const DB = `file:./mfa-test-${process.pid}.db`
process.env.DATABASE_URL = DB

let prisma: PrismaClient
let mfa: typeof import('../mfa')
let userId = ''
let secret = ''
const T = new Date('2026-12-02T12:00:10Z')
const at = (steps: number) => new Date(T.getTime() + steps * 30_000)

beforeAll(async () => {
  execSync('npx prisma db push --skip-generate --accept-data-loss', { env: { ...process.env, DATABASE_URL: DB }, stdio: 'ignore' })
  prisma = (await import('@/lib/db/client')).default
  mfa = await import('../mfa')
  userId = (await prisma.user.create({ data: { email: 'mfa@t.test', password: await bcrypt.hash('pw-123456', 4) } })).id
}, 60_000)

afterAll(async () => {
  await prisma?.$disconnect()
  for (const f of [`mfa-test-${process.pid}.db`, `mfa-test-${process.pid}.db-journal`]) rmSync(`prisma/${f}`, { force: true })
})

describe('two-factor lifecycle', () => {
  it('enrolment stays pending until a valid code confirms it', async () => {
    const s = await mfa.beginEnrolment(userId)
    secret = s.secret
    expect(s.qr).toMatch(/^data:image\/svg\+xml;base64,/)
    const row = await prisma.user.findUniqueOrThrow({ where: { id: userId } })
    expect(row.totpPendingSecret).not.toContain(secret) // stored sealed
    expect(row.totpEnabledAt).toBeNull()
    expect((await mfa.consumeSecondFactor(userId, codeAt(secret, stepOf(T)), T)).ok).toBe(false) // not active yet

    await expect(mfa.confirmEnrolment(userId, '000000', T)).rejects.toMatchObject({ code: 'VALIDATION' })
    const codes = await mfa.confirmEnrolment(userId, codeAt(secret, stepOf(T)), T)
    expect(codes).toHaveLength(10)
    expect((await mfa.mfaStatus(userId)).enabled).toBe(true)
  })

  it('the confirming code cannot be replayed at sign-in; the next one works once', async () => {
    expect((await mfa.consumeSecondFactor(userId, codeAt(secret, stepOf(T)), T)).ok).toBe(false)
    const next = codeAt(secret, stepOf(at(1)))
    expect(await mfa.consumeSecondFactor(userId, next, at(1))).toEqual({ ok: true, method: 'totp' })
    expect((await mfa.consumeSecondFactor(userId, next, at(1))).ok).toBe(false)
  })

  it('concurrent sign-ins with the same code: exactly one succeeds', async () => {
    const c = codeAt(secret, stepOf(at(2)))
    const r = await Promise.all(Array.from({ length: 8 }, () => mfa.consumeSecondFactor(userId, c, at(2))))
    expect(r.filter((x) => x.ok)).toHaveLength(1)
  })

  it('recovery codes work once each', async () => {
    const codes = await mfa.regenerateRecoveryCodes(userId, codeAt(secret, stepOf(at(3))), at(3))
    expect(await mfa.consumeSecondFactor(userId, codes[0].toUpperCase(), at(3))).toEqual({ ok: true, method: 'recovery' })
    expect((await mfa.consumeSecondFactor(userId, codes[0], at(3))).ok).toBe(false)
    expect((await mfa.mfaStatus(userId)).recoveryCodesLeft).toBe(9)
  })

  it('turning it off needs the password and a code', async () => {
    await expect(mfa.disableMfa(userId, 'wrong', codeAt(secret, stepOf(at(4))), at(4))).rejects.toMatchObject({ message: /Password/ })
    await expect(mfa.disableMfa(userId, 'pw-123456', '000000', at(4))).rejects.toMatchObject({ message: /code/ })
    await mfa.disableMfa(userId, 'pw-123456', codeAt(secret, stepOf(at(4))), at(4))
    const row = await prisma.user.findUniqueOrThrow({ where: { id: userId } })
    expect([row.totpSecret, row.totpEnabledAt, row.recoveryCodes]).toEqual([null, null, null])
    expect(await prisma.auditLog.count({ where: { entityId: userId, action: { startsWith: 'MFA_' } } })).toBeGreaterThanOrEqual(3)
  })
})
