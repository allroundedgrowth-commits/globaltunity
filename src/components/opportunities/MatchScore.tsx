import { CheckCircle2, XCircle, HelpCircle, MinusCircle, Zap } from 'lucide-react'
import { cn } from '@/lib/utils/format'
import type { MatchFactor, MatchResult } from '@/types'
import { MATCH_CATEGORY_COLORS, MATCH_CATEGORY_LABELS } from '@/types'

const ICON = {
  PASS: <CheckCircle2 size={15} className="text-success-600 flex-shrink-0 mt-0.5" aria-label="Met" />,
  FAIL: <XCircle size={15} className="text-danger-600 flex-shrink-0 mt-0.5" aria-label="Not met" />,
  UNKNOWN: <HelpCircle size={15} className="text-warning-600 flex-shrink-0 mt-0.5" aria-label="Unknown" />,
  NOT_STATED: <MinusCircle size={15} className="text-surface-400 flex-shrink-0 mt-0.5" aria-label="Not stated" />,
} satisfies Record<MatchFactor['verdict'], React.ReactNode>

const TIER = { HARD: 'Required', STATED: 'Stated by provider', PREFERENCE: 'Your preference' } as const

/** Compact chip for cards: score and category, always with text. */
export function MatchChip({ match }: { match: MatchResult }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold', MATCH_CATEGORY_COLORS[match.category])}>
      <Zap size={11} className="fill-current" aria-hidden />
      {match.category === 'NOT_ELIGIBLE' || match.category === 'ELIGIBILITY_UNKNOWN'
        ? MATCH_CATEGORY_LABELS[match.category]
        : `${match.score} · ${MATCH_CATEGORY_LABELS[match.category]}`}
    </span>
  )
}

function Group({ title, items, icon, tone }: { title: string; items: string[]; icon: React.ReactNode; tone: string }) {
  if (!items.length) return null
  return (
    <div>
      <h3 className={cn('text-xs font-semibold uppercase tracking-wide mb-1.5', tone)}>{title}</h3>
      <ul className="space-y-1.5">
        {items.map((t) => (
          <li key={t} className="text-sm text-surface-700 flex items-start gap-2">{icon}{t}</li>
        ))}
      </ul>
    </div>
  )
}

/** Full match panel: score, category, the three explanation groups, and every criterion. */
export function MatchScore({ match }: { match: MatchResult }) {
  const shown = match.factors.filter((f) => f.verdict !== 'NOT_STATED' || f.tier === 'HARD')
  const unknown = match.factors.filter((f) => f.verdict === 'UNKNOWN')
  const profileMissing = unknown.filter((f) => f.confirmationSource === 'PROFILE').map((f) => f.message)
  const listingMissing = unknown.filter((f) => f.confirmationSource === 'LISTING').map((f) => f.message)
  const manualChecks = unknown.filter((f) => f.confirmationSource === 'MANUAL').map((f) => f.message)
  const classified = new Set([...profileMissing, ...listingMissing, ...manualChecks])
  const otherConfirmations = match.needsConfirmation.filter((message) => !classified.has(message))
  const unknownEligibility = match.category === 'ELIGIBILITY_UNKNOWN'
  return (
    <section className="card p-5" aria-labelledby="match-heading">
      <div className="flex items-center gap-4 mb-4">
        <div className={`${unknownEligibility ? 'w-auto min-w-20 px-3' : 'w-16'} h-16 rounded-full border-4 border-surface-100 flex flex-col items-center justify-center text-center`} aria-hidden>
          {unknownEligibility ? (
            <><HelpCircle size={20} className="text-warning-600" /><span className="text-[10px] font-semibold text-surface-700 leading-tight mt-1">Needs details</span></>
          ) : (
            <><span className="text-xl font-bold text-surface-900 leading-none">{match.score}</span><span className="text-[10px] text-surface-500">/ 100</span></>
          )}
        </div>
        <div>
          <h2 id="match-heading" className="text-xs font-medium text-surface-500 uppercase tracking-wide">Your match</h2>
          <p className="mt-1"><MatchChip match={match} /></p>
          <p className="sr-only">{unknownEligibility ? 'A confirmed score cannot be calculated until the missing eligibility details are supplied.' : `Score ${match.score} out of 100.`}</p>
        </div>
      </div>

      {unknownEligibility && (
        <p className="mb-4 rounded-lg border border-warning-100 bg-warning-50 p-3 text-sm text-surface-700">
          A score is not shown because required eligibility information is missing. The match recalculates whenever your profile or this listing changes.
        </p>
      )}

      <div className="space-y-4">
        <Group title="Why you match" items={match.whyMatch} tone="text-success-700"
          icon={<CheckCircle2 size={14} className="text-success-600 mt-0.5 flex-shrink-0" aria-hidden />} />
        <Group title="Complete your profile" items={profileMissing} tone="text-warning-600"
          icon={<HelpCircle size={14} className="text-warning-600 mt-0.5 flex-shrink-0" aria-hidden />} />
        <Group title="Listing information missing" items={listingMissing} tone="text-warning-600"
          icon={<HelpCircle size={14} className="text-warning-600 mt-0.5 flex-shrink-0" aria-hidden />} />
        <Group title="Check with the provider" items={manualChecks} tone="text-warning-600"
          icon={<HelpCircle size={14} className="text-warning-600 mt-0.5 flex-shrink-0" aria-hidden />} />
        <Group title="What needs confirmation" items={otherConfirmations} tone="text-warning-600"
          icon={<HelpCircle size={14} className="text-warning-600 mt-0.5 flex-shrink-0" aria-hidden />} />
        <Group title="Why you may not qualify" items={match.whyNotQualify} tone="text-danger-600"
          icon={<XCircle size={14} className="text-danger-600 mt-0.5 flex-shrink-0" aria-hidden />} />
      </div>

      <details className="mt-4 border-t border-surface-100 pt-3">
        <summary className="text-xs text-surface-600 cursor-pointer select-none">How this was calculated ({shown.length} criteria)</summary>
        <ul className="mt-3 space-y-2">
          {shown.map((f) => (
            <li key={f.id} className="flex items-start gap-2">
              {ICON[f.verdict]}
              <div>
                <p className="text-xs font-medium text-surface-800">{f.criterion} <span className="font-normal text-surface-500">· {TIER[f.tier]}</span></p>
                <p className="text-xs text-surface-600">{f.message}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-surface-500">
          Required criteria decide the label. A failed required criterion means not eligible, whatever the score. The score reflects
          how well your field, skills, experience and preferences fit, using only what is filled in on both sides.
        </p>
      </details>
    </section>
  )
}
