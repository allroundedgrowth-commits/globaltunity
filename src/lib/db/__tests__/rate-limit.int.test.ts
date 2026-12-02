import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import type { PrismaClient } from '@prisma/client'

const DB = `file:./rl-test-${process.pid}.db`
process.env.DATABASE_URL = DB

let prisma: PrismaClient
let hitCounter: typeof import('../rate-limit').hitCounter
let pruneCounters: typeof import('../rate-limit').pruneCounters

beforeAll(async () => {
  execSync('npx prisma db push --skip-generate --accept-data-loss', { env: { ...process.env, DATABASE_URL: DB }, stdio: 'ignore' })
  prisma = (await import('../client')).default
  ;({ hitCounter, pruneCounters } = await import('../rate-limit'))
}, 60_000)

afterAll(async () => {
  await prisma?.$disconnect()
  for (const f of [`rl-test-${process.pid}.db`, `rl-test-${process.pid}.db-journal`]) rmSync(`prisma/${f}`, { force: true })
})

const t0 = new Date('2026-12-02T12:00:00Z')
const at = (ms: number) => new Date(t0.getTime() + ms)

describe('hitCounter (database)', () => {
  it('allows up to the limit in a window, then rejects with a retry time', async () => {
    const r = [1, 2, 3].map(() => 0)
    for (let i = 0; i < 3; i++) r[i] = (await hitCounter('k1', 2, 1000, at(i))).ok ? 1 : 0
    expect(r).toEqual([1, 1, 0])
    const blocked = await hitCounter('k1', 2, 1000, at(500))
    expect(blocked).toEqual({ ok: false, retryAfterMs: 500 })
  })

  it('starts a new window once the old one ends', async () => {
    expect((await hitCounter('k1', 2, 1000, at(1001))).ok).toBe(true)
    expect((await prisma.rateLimit.findUniqueOrThrow({ where: { key: 'k1' } })).count).toBe(1)
  })

  it('never lets concurrent requests exceed the limit', async () => {
    const results = await Promise.all(Array.from({ length: 25 }, () => hitCounter('burst', 5, 60_000, t0)))
    expect(results.filter((r) => r.ok)).toHaveLength(5)
    expect((await prisma.rateLimit.findUniqueOrThrow({ where: { key: 'burst' } })).count).toBe(5)
  })

  it('keys are independent', async () => {
    expect((await hitCounter('other', 1, 1000, t0)).ok).toBe(true)
    expect((await hitCounter('other', 1, 1000, t0)).ok).toBe(false)
    expect((await hitCounter('another', 1, 1000, t0)).ok).toBe(true)
  })

  it('prunes ended windows only', async () => {
    const removed = await pruneCounters(at(2000))
    expect(removed).toBeGreaterThan(0)
    expect(await prisma.rateLimit.findUnique({ where: { key: 'burst' } })).not.toBeNull()
  })
})
