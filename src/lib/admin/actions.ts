'use server'

import { revalidatePath } from 'next/cache'
import { AppError } from '@/lib/errors'
import * as admin from '@/lib/services/admin'
import * as submissions from '@/lib/services/submissions'

export type ActionState = { ok: true; message?: string; id?: string } | { ok: false; error: string; errors?: Record<string, string> }

/** Maps service errors to a result. Anything that is not an AppError is rethrown. */
async function wrap(fn: () => Promise<ActionState | void>, message?: string): Promise<ActionState> {
  try {
    const r = await fn()
    revalidatePath('/admin', 'layout')
    revalidatePath('/opportunities', 'layout')
    return r ?? { ok: true, message }
  } catch (e) {
    if (e instanceof AppError) return { ok: false, error: e.message }
    throw e
  }
}

export const createOpportunityAction = async (raw: unknown) =>
  wrap(async () => {
    const r = await admin.createOpportunity(raw)
    return r.ok ? { ok: true, id: r.id, message: 'Opportunity created' } : { ok: false, error: 'Fix the highlighted fields', errors: r.errors }
  })

export const updateOpportunityAction = async (id: string, raw: unknown) =>
  wrap(async () => {
    const r = await admin.updateOpportunity(id, raw)
    if (!r.ok) return { ok: false, error: 'Fix the highlighted fields', errors: r.errors }
    return { ok: true, id, message: r.reverify ? 'Saved. Verified details changed, so the listing is back to “awaiting review”.' : 'Saved' }
  })

export const verifyAction = async (id: string, raw: unknown) => wrap(() => admin.verifyOpportunity(id, raw), 'Marked as verified')
export const archiveAction = async (id: string) => wrap(() => admin.archiveOpportunity(id), 'Archived')
export const deleteAction = async (id: string) => wrap(() => admin.deleteOpportunity(id), 'Deleted')
export const runExpiryAction = async () => wrap(async () => ({ ok: true, message: `Expired ${await admin.runExpiry()} listing(s)` }))
export const resolveReportAction = async (id: string, outcome: 'RESOLVED' | 'REJECTED', note: string) => wrap(() => admin.resolveReport(id, outcome, note), 'Report closed')
export const dismissDuplicateAction = async (key: string) => wrap(() => admin.dismissDuplicate(key), 'Dismissed')
export const saveCategoryAction = async (id: string | null, raw: unknown) => wrap(() => admin.saveCategory(id, raw), 'Category saved')
export const setRoleAction = async (userId: string, role: string) => wrap(() => admin.setRole(userId, role), 'Role updated')

export const reviewSubmissionAction = async (id: string, decision: 'APPROVED' | 'REJECTED', note: string) =>
  wrap(async () => {
    const r = await submissions.reviewSubmission(id, decision, note)
    return { ok: true, id: r.opportunityId ?? undefined, message: decision === 'APPROVED' ? 'Published as “not verified”. Check it against the source next.' : 'Rejected' }
  })

export const submitOpportunityAction = async (raw: unknown, meta: unknown) =>
  wrap(async () => {
    const r = await submissions.submitOpportunity(raw, meta)
    return r.ok ? { ok: true, message: 'Thank you. An administrator will review it before it is published.' } : { ok: false, error: 'Fix the highlighted fields', errors: r.errors }
  })

export const bulkArchiveAction = async (ids: unknown) =>
  wrap(async () => { const r = await admin.bulkArchiveOpportunities(ids); return { ok: true, message: `Archived ${r.archived} listing(s)${r.skipped ? `; skipped ${r.skipped}` : ''}.` } })

export const bulkRestoreAction = async (ids: unknown) =>
  wrap(async () => { const r = await admin.bulkRestoreOpportunities(ids); return { ok: true, message: `Restored ${r.restored} listing(s) for review${r.skipped ? `; skipped ${r.skipped}` : ''}.` } })

export const bulkFeaturedAction = async (ids: unknown, featured: boolean) =>
  wrap(async () => { const r = await admin.bulkSetFeatured(ids, featured); return { ok: true, message: `${featured ? 'Featured' : 'Unfeatured'} ${r.changed} listing(s)${r.skipped ? `; skipped ${r.skipped}` : ''}.` } })

export const restoreAction = async (id: string) => wrap(() => admin.restoreOpportunity(id), 'Restored for review')
