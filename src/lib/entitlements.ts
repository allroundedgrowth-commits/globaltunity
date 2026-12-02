// Plan -> feature limits, in one place so plans can change without touching feature code
// (spec 01 R5). There is no payment integration; every user is FREE until one exists.

export type Plan = 'FREE' | 'PRO' | 'ORG'

export interface Entitlements {
  savedLimit: number
  trackedApplicationsLimit: number
  assistantQuestionsPerHour: number
  aiSuggestions: boolean
}

const PLANS: Record<Plan, Entitlements> = {
  FREE: { savedLimit: 25, trackedApplicationsLimit: 15, assistantQuestionsPerHour: 20, aiSuggestions: true },
  PRO: { savedLimit: 500, trackedApplicationsLimit: 200, assistantQuestionsPerHour: 120, aiSuggestions: true },
  ORG: { savedLimit: 500, trackedApplicationsLimit: 200, assistantQuestionsPerHour: 120, aiSuggestions: true },
}

export function entitlementsFor(plan: string | null | undefined): Entitlements {
  return PLANS[(plan as Plan) in PLANS ? (plan as Plan) : 'FREE']
}
