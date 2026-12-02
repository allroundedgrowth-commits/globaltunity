import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import bcrypt from 'bcryptjs'
import type { PrismaClient } from '@prisma/client'
import { codeAt, generateSecret, stepOf } from '@/lib/auth/totp'
import { sealSecret } from '@/lib/auth/secret-box'

const DB = `file:./account-test-${process.pid}.db`
process.env.DATABASE_URL = DB

let prisma: PrismaClient
let account: typeof import('../account')
const T = new Date('2026-12-02T12:00:10Z')

async function makeUser(email: string, pw: string) {
  return (await prisma.user.create({ data: { email, password: await bcrypt.hash(pw, 4) } })).id
}
const passwordIs = async (id: string, pw: string) =>
  bcrypt.compare(pw, (await prisma.user.findUniqueOrThrow({ where: { id } })).password!)

beforeAll(async () => {
  execSync('npx prisma db push --skip-generate --accept-data-loss', { env: { ...process.env, DATABASE_URL: DB }, stdio: 'ignore' })
  prisma = (await import('@/lib/db/client')).default
  account = await import('../account')
}, 60_000)

afterAll(async () => {
  await prisma?.$disconnect()
  for (const f of [`account-test-${process.pid}.db`, `account-test-${process.pid}.db-journal`]) rmSync(`prisma/${f}`, { force: true })
})

describe('changePassword', () => {
  it('rejects a wrong current password and leaves the password unchanged', async () => {
    const id = await makeUser('cp1@t.test', 'old-pass-1')
    await expect(account.changePassword(id, 'wrong-pass', 'new-pass-1')).rejects.toThrow('Current password is incorrect')
    expect(await passwordIs(id, 'old-pass-1')).toBe(true)
  })

  it('rejects reusing the current password', async () => {
    const id = await makeUser('cp2@t.test', 'old-pass-2')
    await expect(account.changePassword(id, 'old-pass-2', 'old-pass-2')).rejects.toThrow('different')
  })

  it('changes the password, expires reset links and writes an audit entry', async () => {
    const id = await makeUser('cp3@t.test', 'old-pass-3')
    await prisma.passwordResetToken.create({ data: { userId: id, tokenHash: 'h-cp3', expiresAt: new Date(Date.now() + 3600_000) } })
    await account.changePassword(id, 'old-pass-3', 'new-pass-3')
    expect(await passwordIs(id, 'new-pass-3')).toBe(true)
    expect(await prisma.passwordResetToken.count({ where: { userId: id, usedAt: null } })).toBe(0)
    expect(await prisma.auditLog.count({ where: { entityId: id, action: 'PASSWORD_CHANGED' } })).toBe(1)
  })

  it('needs a valid, unused code when two-factor is on', async () => {
    const id = await makeUser('cp4@t.test', 'old-pass-4')
    const secret = generateSecret()
    await prisma.user.update({ where: { id }, data: { totpSecret: sealSecret(secret, process.env.AUTH_SECRET!), totpEnabledAt: T } })
    await expect(account.changePassword(id, 'old-pass-4', 'new-pass-4', undefined, T)).rejects.toThrow('Enter a code')
    await expect(account.changePassword(id, 'old-pass-4', 'new-pass-4', '000000', T)).rejects.toThrow('not valid')
    expect(await passwordIs(id, 'old-pass-4')).toBe(true)
    const c = codeAt(secret, stepOf(T))
    await account.changePassword(id, 'old-pass-4', 'new-pass-4', c, T)
    expect(await passwordIs(id, 'new-pass-4')).toBe(true)
    // The same code cannot be used again.
    await expect(account.changePassword(id, 'new-pass-4', 'new-pass-5', c, T)).rejects.toThrow('not valid')
  })
})
