// Integration test: runs the importer against a throwaway SQLite database.

import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import type { PrismaClient } from '@prisma/client'

const DB = `file:./import-test-${process.pid}.db`
process.env.DATABASE_URL = DB

let prisma: PrismaClient
let importOpportunities: typeof import('../import').importOpportunities
let ArraySource: typeof import('../json-file-source').ArraySource

const rec = (o: Record<string, unknown> = {}) => ({
  title: 'Example Scholarship 2026',
  providerName: 'Example Org',
  category: 'scholarships',
  shortDescription: 'Short.',
  fullDescription: 'Long.',
  applicationUrl: 'https://example.org/apply',
  ...o,
})

beforeAll(async () => {
  execSync('npx prisma db push --skip-generate --accept-data-loss', { env: { ...process.env, DATABASE_URL: DB }, stdio: 'ignore' })
  prisma = (await import('@/lib/db/client')).default
  ;({ importOpportunities } = await import('../import'))
  ;({ ArraySource } = await import('../json-file-source'))
  await prisma.opportunityCategory.create({ data: { slug: 'scholarships', name: 'Scholarships' } })
}, 60_000)

afterAll(async () => {
  await prisma?.$disconnect()
  for (const f of [`import-test-${process.pid}.db`, `import-test-${process.pid}.db-journal`]) rmSync(`prisma/${f}`, { force: true })
})

describe('importOpportunities', () => {
  it('dry run reports but writes nothing', async () => {
    const r = await importOpportunities(new ArraySource('t', [rec()]), { dryRun: true })
    expect(r.created).toHaveLength(1)
    expect(await prisma.opportunity.count()).toBe(0)
  })

  it('creates once, then reports unchanged, and logs an audit entry', async () => {
    const first = await importOpportunities(new ArraySource('t', [rec()]))
    expect(first.created).toEqual(['example-scholarship'])
    const again = await importOpportunities(new ArraySource('t', [rec()]))
    expect(again).toMatchObject({ created: [], updated: [], unchanged: ['example-scholarship'] })
    expect(await prisma.opportunity.count()).toBe(1)
    expect(await prisma.auditLog.count({ where: { action: 'IMPORT_CREATE' } })).toBe(1)
  })

  it('treats a new cycle year as the same programme and updates it', async () => {
    const r = await importOpportunities(new ArraySource('t', [rec({ title: 'Example Scholarship 2027', shortDescription: 'New round.' })]))
    expect(r.updated).toEqual(['example-scholarship'])
    expect(await prisma.opportunity.count()).toBe(1)
  })

  it('returns an admin-verified record to PENDING when its content changes', async () => {
    await prisma.opportunity.update({ where: { slug: 'example-scholarship' }, data: { verificationStatus: 'VERIFIED', lastVerifiedAt: new Date() } })
    const r = await importOpportunities(new ArraySource('t', [rec({ shortDescription: 'Changed again.' })]))
    expect(r.reverification).toEqual(['example-scholarship'])
    const row = await prisma.opportunity.findUniqueOrThrow({ where: { slug: 'example-scholarship' } })
    expect(row.verificationStatus).toBe('PENDING')
    expect(row.lastVerifiedAt).toBeNull()
  })

  it('writes nothing for invalid records and reports why', async () => {
    const r = await importOpportunities(new ArraySource('t', [
      rec({ title: 'Bad 1', verificationStatus: 'VERIFIED' }),
      rec({ title: 'Bad 2', category: 'nope' }),
    ]))
    expect(r.invalid.map((i) => i.path)).toEqual(['verificationStatus', 'category'])
    expect(await prisma.opportunity.count()).toBe(1)
  })

  it('flags a different programme with the same application URL but does not merge it', async () => {
    const r = await importOpportunities(new ArraySource('t', [rec({ title: 'Another Award', applicationUrl: 'https://www.example.org/apply/' })]))
    expect(r.created).toEqual(['another-award'])
    expect(r.possibleDuplicates).toEqual([{ slug: 'another-award', matches: ['example-scholarship'], reason: 'same application URL' }])
    expect(await prisma.opportunity.count()).toBe(2)
  })

  it('imports a past closing date as EXPIRED', async () => {
    await importOpportunities(new ArraySource('t', [rec({
      title: 'Old Fellowship', applicationUrl: 'https://old.example.org',
      sourceUrl: 'https://old.example.org/rules', sourceCheckedAt: '2026-01-01',
      closingDate: '2026-02-01T00:00:00Z', timeZone: 'UTC', applicationCycle: 'CLOSED',
    })]))
    const row = await prisma.opportunity.findUniqueOrThrow({ where: { slug: 'old-fellowship' } })
    expect(row.status).toBe('EXPIRED')
  })
})
