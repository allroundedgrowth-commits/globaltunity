// Integration: organisation accounts. Only the session is faked; Prisma and all rules run for real.

import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import { execSync } from 'node:child_process'
import { rmSync } from 'node:fs'
import type { PrismaClient } from '@prisma/client'

const DB = `file:./orgs-test-${process.pid}.db`
process.env.DATABASE_URL = DB

const session: { user: { id: string; role: string; mfa: boolean } | null } = { user: null }
vi.mock('@/lib/auth/index', () => ({ auth: async () => (session.user ? { user: session.user } : null) }))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))
const as = (id: string, role = 'USER') => { session.user = { id, role, mfa: role !== 'USER' } }

let prisma: PrismaClient
let orgs: typeof import('../organizations')
let subs: typeof import('../submissions')
const u: Record<string, string> = {}

const record = (title: string) => ({
  title, providerName: 'Org Provider', category: 'fellowships', shortDescription: 'S', fullDescription: 'F',
  applicationUrl: `https://org.example.org/${encodeURIComponent(title)}`, eligibleCountries: ['ALL'],
})

beforeAll(async () => {
  execSync('npx prisma db push --skip-generate --accept-data-loss', { env: { ...process.env, DATABASE_URL: DB }, stdio: 'ignore' })
  prisma = (await import('@/lib/db/client')).default
  orgs = await import('../organizations')
  subs = await import('../submissions')
  await prisma.opportunityCategory.create({ data: { slug: 'fellowships', name: 'Fellowships' } })
  for (const k of ['owner', 'member', 'outsider', 'admin']) {
    u[k] = (await prisma.user.create({ data: { email: `${k}@org.test`, role: k === 'admin' ? 'ADMIN' : 'USER', totpEnabledAt: k === 'admin' ? new Date() : null } })).id
  }
}, 60_000)

afterAll(async () => {
  await prisma?.$disconnect()
  for (const f of [`orgs-test-${process.pid}.db`, `orgs-test-${process.pid}.db-journal`]) rmSync(`prisma/${f}`, { force: true })
})

describe('organisations', () => {
  let orgId = ''

  it('validates input and creates the organisation with its owner', async () => {
    as(u.owner)
    await expect(orgs.createOrganization({ name: 'Acme Foundation', website: 'http://acme.example' })).rejects.toThrow('https://')
    const o = await orgs.createOrganization({ name: 'Acme Foundation', website: 'https://acme.example', description: 'Grants' })
    expect(o.slug).toBe('acme-foundation')
    orgId = o.id
    expect((await orgs.createOrganization({ name: 'Acme Foundation', website: 'https://acme2.example' })).slug).toBe('acme-foundation-2')
    await orgs.createOrganization({ name: 'Third', website: 'https://third.example' })
    await expect(orgs.createOrganization({ name: 'Fourth', website: 'https://fourth.example' })).rejects.toThrow('up to 3')
  })

  it('only the owner manages members; members can leave', async () => {
    as(u.outsider)
    await expect(orgs.addMember(orgId, 'outsider@org.test')).rejects.toThrow('not found')
    as(u.owner)
    await expect(orgs.addMember(orgId, 'nobody@org.test')).rejects.toThrow('create a Globetunity account')
    await orgs.addMember(orgId, 'member@org.test')
    as(u.member)
    await expect(orgs.addMember(orgId, 'outsider@org.test')).rejects.toThrow('Only the owner')
    await expect(orgs.removeMember(orgId, u.owner)).rejects.toThrow('Only the owner')
    expect(await orgs.manageOrganization(u.member, 'acme-foundation')).not.toBeNull()
    expect(await orgs.manageOrganization(u.outsider, 'acme-foundation')).toBeNull()
  })

  it('submissions for an organisation need membership, and approval links the listing', async () => {
    as(u.outsider)
    await expect(subs.submitOpportunity(record('Sneaky Grant'), { organizationId: orgId })).rejects.toThrow('not found')
    as(u.member)
    const r = await subs.submitOpportunity(record('Acme Fellowship'), { organizationId: orgId })
    expect(r.ok).toBe(true)
    as(u.admin, 'ADMIN')
    const { opportunityId } = await subs.reviewSubmission((r as { id: string }).id, 'APPROVED', 'Checked the page')
    expect((await prisma.opportunity.findUniqueOrThrow({ where: { id: opportunityId! } })).organizationId).toBe(orgId)
    const page = await orgs.publicOrganization('acme-foundation')
    expect(page?.opportunities.map((o) => o.title)).toEqual(['Acme Fellowship'])
    expect((await orgs.postedBy(opportunityId!))?.name).toBe('Acme Foundation')
  })

  it('admins verify; changing the name or website removes verification', async () => {
    as(u.owner)
    await expect(orgs.setOrganizationVerified(orgId, true)).rejects.toThrow()
    as(u.admin, 'ADMIN')
    await orgs.setOrganizationVerified(orgId, true)
    as(u.owner)
    expect((await orgs.updateOrganization(orgId, { name: 'Acme Foundation', website: 'https://acme.example', description: 'New text' })).reverify).toBe(false)
    expect((await orgs.updateOrganization(orgId, { name: 'Acme Foundation', website: 'https://acme-new.example' })).reverify).toBe(true)
    expect((await prisma.organization.findUniqueOrThrow({ where: { id: orgId } })).verifiedAt).toBeNull()
  })

  it('when the owner deletes their account, the oldest member becomes owner; empty organisations are removed', async () => {
    await orgs.handOverOrganizations(u.owner)
    expect((await prisma.organizationMember.findUniqueOrThrow({ where: { organizationId_userId: { organizationId: orgId, userId: u.member } } })).role).toBe('OWNER')
    expect(await prisma.organization.count({ where: { slug: 'third' } })).toBe(0)
    // Listings survive organisation deletion.
    as(u.member)
    await orgs.deleteOrganization(orgId)
    expect(await prisma.opportunity.count({ where: { title: 'Acme Fellowship' } })).toBe(1)
  })
})
