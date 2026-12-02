import { calculateMatch, compareMatches, recommendable } from '@/lib/matching/engine'
import type { MatchResult, OpportunityWithCategory, UserProfileData } from '@/types'

export type Matched = OpportunityWithCategory & { match: MatchResult }

export const withMatches = (items: OpportunityWithCategory[], profile: UserProfileData, now = new Date()): Matched[] =>
  items.map((o) => ({ ...o, match: calculateMatch(o, profile, now) }))

export const sortByMatch = (items: Matched[]) => [...items].sort(compareMatches)

export const recommendations = (items: Matched[], now = new Date()) =>
  sortByMatch(items.filter((o) => recommendable(o.match, o, now)))
