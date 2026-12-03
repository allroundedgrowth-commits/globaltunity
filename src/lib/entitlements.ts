// Plan -> feature limits, in one place so plans can change without touching feature code
// (spec 01 R5). Pro is paid through Paystack (src/lib/services/billing.ts).

export type Plan = 'FREE' | 'PRO' | 'ORG'

export interface Entitlements {
  savedLimit: number
  trackedApplicationsLimit: number
  assistantQuestionsPerHour: number
  aiSuggestions: boolean
  documentStorageBytes: number
}

const MB = 1024 * 1024

const PLANS: Record<Plan, Entitlements> = {
  FREE: { savedLimit: 25, trackedApplicationsLimit: 15, assistantQuestionsPerHour: 20, aiSuggestions: true, documentStorageBytes: 50 * MB },
  PRO: { savedLimit: 500, trackedApplicationsLimit: 10_000, assistantQuestionsPerHour: 120, aiSuggestions: true, documentStorageBytes: 500 * MB },
  ORG: { savedLimit: 500, trackedApplicationsLimit: 10_000, assistantQuestionsPerHour: 120, aiSuggestions: true, documentStorageBytes: 500 * MB },
}

export function entitlementsFor(plan: string | null | undefined): Entitlements {
  return PLANS[(plan as Plan) in PLANS ? (plan as Plan) : 'FREE']
}

/** What the pricing page lists, derived from the limits above so the two never disagree. */
export function planFeatures(plan: Plan): string[] {
  const e = PLANS[plan]
  return [
    `Save up to ${e.savedLimit.toLocaleString('en')} listings`,
    e.trackedApplicationsLimit >= 10_000 ? 'Track as many applications as you need' : `Track up to ${e.trackedApplicationsLimit} applications`,
    `${e.assistantQuestionsPerHour} assistant questions an hour`,
    `${Math.round(e.documentStorageBytes / MB)} MB of document storage`,
  ]
}
