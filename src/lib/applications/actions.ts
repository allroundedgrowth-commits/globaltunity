'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { requireUser } from '@/lib/auth/guards'
import prisma from '@/lib/db/client'
import * as db from '@/lib/db/applications'
import { getOpportunityById } from '@/lib/db/opportunities'
import { entitlementsFor } from '@/lib/entitlements'
import { deleteStoredFiles } from '@/lib/services/documents'
import { checklistSchema, seedChecklist, statusSideEffects, STATUSES } from './logic'
import type { ApplicationStatus } from '@/types'

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string }
const id = z.string().min(1).max(40)
const done = (appId?: string) => {
  revalidatePath('/applications')
  revalidatePath('/dashboard')
  if (appId) revalidatePath(`/applications/${appId}`)
}

async function plan(userId: string) {
  return (await prisma.user.findUnique({ where: { id: userId }, select: { plan: true } }))?.plan
}

export async function startApplicationAction(opportunityId: string): Promise<Result<{ id: string }>> {
  const user = await requireUser()
  if (!id.safeParse(opportunityId).success) return { ok: false, error: 'Invalid opportunity' }

  const existing = await db.findApplicationFor(user.id, opportunityId)
  if (existing) return { ok: true, id: existing.id }

  const o = await getOpportunityById(opportunityId)
  if (!o || o.status !== 'ACTIVE') return { ok: false, error: 'This opportunity is no longer available' }

  const limit = entitlementsFor(await plan(user.id)).trackedApplicationsLimit
  if ((await db.countApplications(user.id)) >= limit) return { ok: false, error: `You can track up to ${limit} applications on your plan` }

  const created = await db.createApplication(user.id, opportunityId, seedChecklist(o.applicationRequirements))
  done(created.id)
  return { ok: true, id: created.id }
}

export async function updateStatusAction(appId: string, status: ApplicationStatus): Promise<Result> {
  const user = await requireUser()
  if (!id.safeParse(appId).success || !STATUSES.includes(status)) return { ok: false, error: 'Invalid status' }
  const app = await db.getApplication(user.id, appId)
  if (!app) return { ok: false, error: 'Application not found' }
  await db.updateApplication(user.id, appId, { status, ...statusSideEffects(app, status, new Date()) })
  done(appId)
  return { ok: true }
}

const dateField = z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).transform((s) => (s ? new Date(`${s}T23:59:00Z`) : null))

const detailsSchema = z.object({
  notes: z.string().max(5000).transform((s) => s.trim() || null),
  deadline: dateField,
  submittedAt: dateField,
  decisionAt: dateField,
})

export async function saveDetailsAction(appId: string, raw: unknown): Promise<Result> {
  const user = await requireUser()
  const parsed = detailsSchema.safeParse(raw)
  if (!id.safeParse(appId).success || !parsed.success) return { ok: false, error: parsed.success ? 'Invalid application' : parsed.error.issues[0].message }
  const { submittedAt, decisionAt } = parsed.data
  if (submittedAt && decisionAt && decisionAt < submittedAt) return { ok: false, error: 'The decision date is before the submission date' }
  if (!(await db.updateApplication(user.id, appId, parsed.data))) return { ok: false, error: 'Application not found' }
  done(appId)
  return { ok: true }
}

export async function saveChecklistAction(appId: string, raw: unknown): Promise<Result> {
  const user = await requireUser()
  const parsed = checklistSchema.safeParse(raw)
  if (!id.safeParse(appId).success || !parsed.success) return { ok: false, error: 'Invalid checklist' }
  if (!(await db.updateApplication(user.id, appId, { checklist: parsed.data }))) return { ok: false, error: 'Application not found' }
  done(appId)
  return { ok: true }
}

export async function deleteApplicationAction(appId: string): Promise<Result> {
  const user = await requireUser()
  if (!id.safeParse(appId).success) return { ok: false, error: 'Application not found' }
  await deleteStoredFiles({ applicationId: appId, userId: user.id })
  if (!(await db.deleteApplication(user.id, appId))) return { ok: false, error: 'Application not found' }
  done()
  return { ok: true }
}
