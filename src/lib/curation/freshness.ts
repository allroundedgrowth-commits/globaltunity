// Derived listing freshness. It is deliberately not persisted, so timestamps cannot drift from it.

export type FreshnessLabel = 'Fresh' | 'Due for review' | 'Stale' | 'Link issue'
export interface Freshness {
  score: number
  label: FreshnessLabel
  sourceAgeDays: number | null
  verifiedAgeDays: number | null
  linkAgeDays: number | null
}
const DAY = 86_400_000
const age = (value: Date | null | undefined, now: Date) => value ? Math.max(0, Math.floor((now.getTime() - value.getTime()) / DAY)) : null

export function freshnessOf(input: { status: string; sourceCheckedAt: Date | null; lastVerifiedAt?: Date | null; linkStatus?: string | null; linkCheckedAt?: Date | null }, now = new Date()): Freshness {
  const sourceAgeDays = age(input.sourceCheckedAt, now)
  const verifiedAgeDays = age(input.lastVerifiedAt, now)
  const linkAgeDays = age(input.linkCheckedAt, now)
  if (input.linkStatus === 'BROKEN') return { score: 0, label: 'Link issue', sourceAgeDays, verifiedAgeDays, linkAgeDays }
  if (input.status !== 'ACTIVE' || sourceAgeDays === null) return { score: 20, label: 'Stale', sourceAgeDays, verifiedAgeDays, linkAgeDays }
  const sourceScore = sourceAgeDays <= 30 ? 60 : sourceAgeDays <= 90 ? 35 : 10
  const verifiedScore = verifiedAgeDays === null ? 0 : verifiedAgeDays <= 30 ? 25 : verifiedAgeDays <= 90 ? 15 : 5
  const linkScore = input.linkStatus === 'OK' && (linkAgeDays ?? 999) <= 30 ? 15 : 0
  const score = Math.min(100, sourceScore + verifiedScore + linkScore)
  return { score, label: score >= 75 ? 'Fresh' : score >= 40 ? 'Due for review' : 'Stale', sourceAgeDays, verifiedAgeDays, linkAgeDays }
}
