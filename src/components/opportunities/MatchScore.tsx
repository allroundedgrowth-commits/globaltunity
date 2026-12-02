'use client'

import { useState } from 'react'
import { ChevronDown, ChevronUp, CheckCircle2, XCircle, AlertCircle, HelpCircle, Zap } from 'lucide-react'
import { cn } from '@/lib/utils/format'
import type { MatchResult, MatchFactor } from '@/types'
import { MATCH_CATEGORY_LABELS, MATCH_CATEGORY_COLORS } from '@/types'

interface MatchScoreProps {
  match: MatchResult
  compact?: boolean
}

function FactorIcon({ status }: { status: MatchFactor['status'] }) {
  const props = { size: 16 }
  if (status === 'PASS') return <CheckCircle2 {...props} className="text-success-500 flex-shrink-0" />
  if (status === 'FAIL') return <XCircle {...props} className="text-danger-500 flex-shrink-0" />
  if (status === 'PARTIAL') return <AlertCircle {...props} className="text-warning-500 flex-shrink-0" />
  return <HelpCircle {...props} className="text-surface-400 flex-shrink-0" />
}

function ScoreRing({ score }: { score: number }) {
  const radius = 28
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (score / 100) * circumference

  return (
    <div className="relative w-20 h-20 flex items-center justify-center">
      <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 72 72">
        <circle
          cx="36" cy="36" r={radius}
          className="fill-none stroke-surface-100"
          strokeWidth="6"
        />
        <circle
          cx="36" cy="36" r={radius}
          className={cn(
            'fill-none transition-all duration-700',
            score >= 75 ? 'stroke-success-500' :
            score >= 55 ? 'stroke-brand-500' :
            score >= 35 ? 'stroke-warning-500' :
            'stroke-surface-300'
          )}
          strokeWidth="6"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <div className="text-center">
        <p className="text-xl font-bold text-surface-900 leading-none">{score}</p>
        <p className="text-xs text-surface-500 leading-none">/ 100</p>
      </div>
    </div>
  )
}

export function MatchScore({ match, compact = false }: MatchScoreProps) {
  const [expanded, setExpanded] = useState(!compact)

  const categoryColor = MATCH_CATEGORY_COLORS[match.category]
  const categoryLabel = MATCH_CATEGORY_LABELS[match.category]

  if (compact) {
    return (
      <div className={cn('inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-semibold', categoryColor)}>
        <Zap size={13} className="fill-current" />
        {match.score}% · {categoryLabel}
      </div>
    )
  }

  return (
    <div className="card">
      <div className="p-5">
        {/* Header */}
        <div className="flex items-center gap-4 mb-4">
          <ScoreRing score={match.score} />
          <div>
            <p className="text-xs font-medium text-surface-500 uppercase tracking-wide mb-1">
              Your Match Score
            </p>
            <div className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-sm font-semibold', categoryColor)}>
              <Zap size={13} className="fill-current" />
              {categoryLabel}
            </div>
            <p className="text-xs text-surface-500 mt-1.5">
              Based on your profile
            </p>
          </div>
        </div>

        {/* Summary sections */}
        <div className="space-y-3">
          {match.whyMatch.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-success-700 uppercase tracking-wide mb-1.5">
                ✓ Why You Match
              </p>
              <ul className="space-y-1">
                {match.whyMatch.map((reason, i) => (
                  <li key={i} className="text-sm text-surface-700 flex items-start gap-2">
                    <CheckCircle2 size={14} className="text-success-500 mt-0.5 flex-shrink-0" />
                    {reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {match.needsConfirmation.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-warning-600 uppercase tracking-wide mb-1.5">
                ⚠ Needs Confirmation
              </p>
              <ul className="space-y-1">
                {match.needsConfirmation.map((item, i) => (
                  <li key={i} className="text-sm text-surface-700 flex items-start gap-2">
                    <HelpCircle size={14} className="text-warning-500 mt-0.5 flex-shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {match.whyNotQualify.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-danger-600 uppercase tracking-wide mb-1.5">
                ✗ May Not Qualify
              </p>
              <ul className="space-y-1">
                {match.whyNotQualify.map((reason, i) => (
                  <li key={i} className="text-sm text-surface-700 flex items-start gap-2">
                    <XCircle size={14} className="text-danger-500 mt-0.5 flex-shrink-0" />
                    {reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Detail toggle */}
        {match.factors.length > 0 && (
          <>
            <button
              onClick={() => setExpanded(!expanded)}
              className="mt-4 flex items-center gap-1 text-xs text-surface-500 hover:text-surface-700 transition-colors"
            >
              {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              {expanded ? 'Hide' : 'Show'} detailed breakdown ({match.factors.length} criteria)
            </button>

            {expanded && (
              <div className="mt-3 space-y-2 pt-3 border-t border-surface-100">
                {match.factors.map((factor, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <FactorIcon status={factor.status} />
                    <div>
                      <p className="text-xs font-medium text-surface-800 flex items-center gap-1.5">
                        {factor.criterion}
                        {factor.isMandatory && (
                          <span className="text-xs text-danger-500 font-normal">(required)</span>
                        )}
                      </p>
                      <p className="text-xs text-surface-500">{factor.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
