'use server'

import { revalidatePath } from 'next/cache'
import { AppError } from '@/lib/errors'
import * as orgs from '@/lib/services/organizations'

type R = { ok: true; message?: string; slug?: string } | { ok: false; error: string }

async function wrap(fn: () => Promise<{ message?: string; slug?: string } | void>): Promise<R> {
  try {
    const r = (await fn()) ?? {}
    revalidatePath('/organizations', 'layout')
    return { ok: true, ...r }
  } catch (e) {
    if (e instanceof AppError) return { ok: false, error: e.message }
    throw e
  }
}

export const createOrganizationAction = async (raw: unknown) => wrap(async () => ({ slug: (await orgs.createOrganization(raw)).slug }))
export const updateOrganizationAction = async (id: string, raw: unknown) =>
  wrap(async () => ({ message: (await orgs.updateOrganization(id, raw)).reverify ? 'Saved. Because the name or website changed, an administrator will verify the organisation again.' : 'Saved.' }))
export const addMemberAction = async (id: string, email: string) => wrap(async () => { await orgs.addMember(id, email); return { message: 'Member added.' } })
export const removeMemberAction = async (id: string, userId: string) => wrap(async () => { await orgs.removeMember(id, userId); return { message: 'Removed.' } })
export const deleteOrganizationAction = async (id: string) => wrap(async () => { await orgs.deleteOrganization(id); return { message: 'Organisation deleted.' } })
export const setOrganizationVerifiedAction = async (id: string, verified: boolean) =>
  wrap(async () => { await orgs.setOrganizationVerified(id, verified); revalidatePath('/admin/organizations'); return { message: verified ? 'Verified.' : 'Verification removed.' } })
