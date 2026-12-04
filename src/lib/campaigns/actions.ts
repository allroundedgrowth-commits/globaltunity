'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { AppError } from '@/lib/errors'
import * as campaigns from '@/lib/services/campaigns'

export type CampaignActionResult = { ok: true; id?: string; message?: string } | { ok: false; error: string }
async function result(fn: () => Promise<CampaignActionResult | void>, message?: string): Promise<CampaignActionResult> {
  try {
    const r = await fn()
    revalidatePath('/organizations', 'layout')
    revalidatePath('/opportunities', 'layout')
    return r ?? { ok: true, message }
  } catch (e) {
    if (e instanceof AppError) return { ok: false, error: e.message }
    throw e
  }
}

export async function createCampaignAction(organizationSlug: string, raw: unknown) {
  return result(async () => {
    const c = await campaigns.createCampaign(organizationSlug, raw)
    return { ok: true, id: c.id }
  })
}

export async function campaignCheckoutAction(organizationSlug: string, campaignId: string) {
  let url: string
  try { url = await campaigns.startCampaignCheckout(campaignId) }
  catch (e) {
    if (e instanceof AppError) redirect(`/organizations/${organizationSlug}/campaigns/${campaignId}?error=${encodeURIComponent(e.message)}`)
    throw e
  }
  redirect(url)
}

export async function submitCampaignAction(campaignId: string, answers: unknown, consent: unknown) {
  return result(async () => {
    const s = await campaigns.submitCampaignApplication(campaignId, answers, consent)
    return { ok: true, id: s.id, message: 'Application submitted' }
  })
}

export async function withdrawCampaignAction(submissionId: string) {
  return result(() => campaigns.withdrawCampaignApplication(submissionId), 'Application withdrawn and answers erased')
}

export async function decideCampaignAction(campaignId: string, submissionId: string, status: string, note: string) {
  return result(() => campaigns.decideCampaignSubmission(campaignId, submissionId, status, note), 'Decision saved')
}
