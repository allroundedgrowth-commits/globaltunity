// Organisation accounts: a provider's page, its members, and listings submitted on its behalf.
// Membership is checked here for every change; admins verify organisations separately.

import { z } from 'zod'
import prisma from '@/lib/db/client'
import { requireAdmin, requireUser } from '@/lib/auth/guards'
import { AppError } from '@/lib/errors'
import { rateLimit } from '@/lib/rate-limit'
import { slugify } from '@/lib/utils/format'

export const MAX_OWNED = 3
export const MAX_MEMBERS = 20

export const orgInputSchema = z.object({
  name: z.string().trim().min(2, 'Enter the organisation name').max(120),
  website: z.string().trim().url('Enter the full web address').max(300).refine((u) => u.startsWith('https://'), 'Use an https:// address'),
  description: z.string().trim().max(2000).optional().transform((s) => s || null),
})

const audit = (actorId: string, action: string, entityId: string, diff?: unknown) =>
  prisma.auditLog.create({ data: { actorId, action, entity: 'Organization', entityId, diff: diff === undefined ? null : JSON.stringify(diff) } })

async function membership(userId: string, organizationId: string) {
  return prisma.organizationMember.findUnique({ where: { organizationId_userId: { organizationId, userId } }, select: { role: true } })
}

async function requireMember(userId: string, organizationId: string, owner = false) {
  const m = await membership(userId, organizationId)
  if (!m || (owner && m.role !== 'OWNER')) throw new AppError(m ? 'FORBIDDEN' : 'NOT_FOUND', m ? 'Only the owner can do this' : 'Organisation not found')
  return m
}

async function uniqueSlug(name: string) {
  const base = slugify(name).slice(0, 60) || 'organisation'
  for (let i = 0; i < 50; i++) {
    const slug = i ? `${base}-${i + 1}` : base
    if (!(await prisma.organization.findUnique({ where: { slug }, select: { id: true } }))) return slug
  }
  throw new AppError('CONFLICT', 'Choose a more specific name')
}

export async function createOrganization(raw: unknown) {
  const user = await requireUser()
  const parsed = orgInputSchema.safeParse(raw)
  if (!parsed.success) throw new AppError('VALIDATION', parsed.error.issues[0].message)
  if (!(await rateLimit(`org:create:${user.id}`, 5, 24 * 60 * 60 * 1000)).ok) throw new AppError('RATE_LIMITED', 'Try again tomorrow')
  if ((await prisma.organizationMember.count({ where: { userId: user.id, role: 'OWNER' } })) >= MAX_OWNED) {
    throw new AppError('CONFLICT', `You can own up to ${MAX_OWNED} organisations`)
  }
  const org = await prisma.organization.create({
    data: { ...parsed.data, slug: await uniqueSlug(parsed.data.name), members: { create: { userId: user.id, role: 'OWNER' } } },
    select: { id: true, slug: true },
  })
  await audit(user.id, 'ORG_CREATED', org.id)
  return org
}

export async function updateOrganization(organizationId: string, raw: unknown) {
  const user = await requireUser()
  await requireMember(user.id, organizationId, true)
  const parsed = orgInputSchema.safeParse(raw)
  if (!parsed.success) throw new AppError('VALIDATION', parsed.error.issues[0].message)
  const before = await prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { name: true, website: true, verifiedAt: true } })
  // Verification covered the name and website; changing either needs a fresh check.
  const reverify = !!before.verifiedAt && (before.name !== parsed.data.name || before.website !== parsed.data.website)
  await prisma.organization.update({ where: { id: organizationId }, data: { ...parsed.data, ...(reverify ? { verifiedAt: null, verifiedBy: null } : {}) } })
  await audit(user.id, 'ORG_UPDATED', organizationId, { reverify })
  return { reverify }
}

export async function addMember(organizationId: string, email: string) {
  const user = await requireUser()
  await requireMember(user.id, organizationId, true)
  const e = z.string().trim().toLowerCase().email().safeParse(email)
  if (!e.success) throw new AppError('VALIDATION', 'Enter an email address')
  const target = await prisma.user.findUnique({ where: { email: e.data }, select: { id: true } })
  // Same message either way, so this can't be used to find out who has an account.
  if (!target) throw new AppError('NOT_FOUND', 'Ask them to create a Globetunity account with that email first, then add them')
  if ((await prisma.organizationMember.count({ where: { organizationId } })) >= MAX_MEMBERS) throw new AppError('CONFLICT', `Organisations can have up to ${MAX_MEMBERS} members`)
  await prisma.organizationMember.upsert({ where: { organizationId_userId: { organizationId, userId: target.id } }, update: {}, create: { organizationId, userId: target.id } })
  await audit(user.id, 'ORG_MEMBER_ADDED', organizationId, { userId: target.id })
}

export async function removeMember(organizationId: string, memberUserId: string) {
  const user = await requireUser()
  const self = memberUserId === user.id
  await requireMember(user.id, organizationId, !self) // anyone may leave; only the owner removes others
  const target = await membership(memberUserId, organizationId)
  if (!target) throw new AppError('NOT_FOUND', 'Not a member')
  if (target.role === 'OWNER') throw new AppError('CONFLICT', 'The owner cannot be removed. Delete the organisation instead.')
  await prisma.organizationMember.delete({ where: { organizationId_userId: { organizationId, userId: memberUserId } } })
  await audit(user.id, 'ORG_MEMBER_REMOVED', organizationId, { userId: memberUserId })
}

export async function deleteOrganization(organizationId: string) {
  const user = await requireUser()
  await requireMember(user.id, organizationId, true)
  if (await prisma.applicationCampaign.count({ where: { organizationId } })) {
    throw new AppError('CONFLICT', 'An organisation with campaign financial records cannot be deleted. Contact support if it must be closed.')
  }
  // Listings stay (they were reviewed and may be tracked by users); they just lose the link.
  await prisma.organization.delete({ where: { id: organizationId } })
  await audit(user.id, 'ORG_DELETED', organizationId)
}

/** Refuses account deletion before files or ownership are changed when campaign history has no successor owner. */
export async function assertOrganizationsCanBeHandedOver(userId: string) {
  const owned = await prisma.organizationMember.findMany({ where: { userId, role: 'OWNER' }, select: { organizationId: true } })
  for (const { organizationId } of owned) {
    const [next, campaigns] = await Promise.all([
      prisma.organizationMember.findFirst({ where: { organizationId, userId: { not: userId } }, select: { id: true } }),
      prisma.applicationCampaign.count({ where: { organizationId } }),
    ])
    if (!next && campaigns) throw new AppError('CONFLICT', 'Add another organisation member before deleting this account; campaign records need a new owner')
  }
}

/** Before an account is deleted: hand each owned organisation to its longest-standing member, or delete it. */
export async function handOverOrganizations(userId: string) {
  const owned = await prisma.organizationMember.findMany({ where: { userId, role: 'OWNER' }, select: { organizationId: true } })
  // Check first so account deletion cannot partly mutate organisations before discovering
  // that a campaign's financial history would be orphaned.
  await assertOrganizationsCanBeHandedOver(userId)
  for (const { organizationId } of owned) {
    const next = await prisma.organizationMember.findFirst({ where: { organizationId, userId: { not: userId } }, orderBy: { createdAt: 'asc' } })
    if (next) {
      await prisma.organizationMember.update({ where: { id: next.id }, data: { role: 'OWNER' } })
      await audit(userId, 'ORG_OWNER_CHANGED', organizationId, { to: next.userId })
    } else {
      await prisma.organization.delete({ where: { id: organizationId } })
      await audit(userId, 'ORG_DELETED', organizationId, { reason: 'owner deleted account' })
    }
  }
}

export async function myOrganizations(userId: string) {
  return prisma.organizationMember.findMany({
    where: { userId },
    orderBy: { createdAt: 'asc' },
    select: { role: true, organization: { select: { id: true, slug: true, name: true, verifiedAt: true } } },
  })
}

/** Public page data. Only published (ACTIVE) listings are shown. */
export async function publicOrganization(slug: string) {
  return prisma.organization.findUnique({
    where: { slug },
    select: {
      id: true, slug: true, name: true, website: true, description: true, verifiedAt: true, createdAt: true,
      opportunities: { where: { status: 'ACTIVE' }, orderBy: { closingDate: 'asc' }, select: { slug: true, title: true, closingDate: true, verificationStatus: true } },
    },
  })
}

/** Data for the manage page, for members only. */
export async function manageOrganization(userId: string, slug: string) {
  const org = await prisma.organization.findUnique({
    where: { slug },
    include: {
      members: { orderBy: { createdAt: 'asc' }, select: { role: true, userId: true, user: { select: { name: true, email: true } } } },
      submissions: { orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, title: true, status: true, reviewNote: true, createdAt: true, opportunityId: true } },
      campaigns: { orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, title: true, status: true, paidAt: true, opensAt: true, closesAt: true, _count: { select: { submissions: true } } } },
    },
  })
  const me = org?.members.find((m) => m.userId === userId)
  if (!org || !me) return null
  const now = new Date()
  return { org: { ...org, campaigns: org.campaigns.map((c) => ({ ...c, status: c.closesAt < now ? 'CLOSED' : c.status })) }, role: me.role }
}

/** For submissions: the organisation id if the user is a member, otherwise an error. */
export async function organizationForSubmission(userId: string, organizationId: string | null | undefined) {
  if (!organizationId) return null
  await requireMember(userId, organizationId)
  return organizationId
}

// ── Admin ──

export async function listOrganizationsForAdmin() {
  await requireAdmin()
  return prisma.organization.findMany({
    orderBy: [{ verifiedAt: { sort: 'asc', nulls: 'first' } }, { createdAt: 'desc' }],
    select: { id: true, slug: true, name: true, website: true, verifiedAt: true, createdAt: true, _count: { select: { members: true, opportunities: true, submissions: true } } },
  })
}

export async function setOrganizationVerified(organizationId: string, verified: boolean) {
  const admin = await requireAdmin()
  await prisma.organization.update({ where: { id: organizationId }, data: verified ? { verifiedAt: new Date(), verifiedBy: admin.id } : { verifiedAt: null, verifiedBy: null } })
  await audit(admin.id, verified ? 'ORG_VERIFIED' : 'ORG_UNVERIFIED', organizationId)
}

/** The organisation that posted a listing, for the "Posted by" line. */
export async function postedBy(opportunityId: string) {
  const o = await prisma.opportunity.findUnique({ where: { id: opportunityId }, select: { organization: { select: { slug: true, name: true, verifiedAt: true } } } })
  return o?.organization ?? null
}
