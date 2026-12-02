'use client'

import Link from 'next/link'
import { Calendar, MapPin, Zap, Bookmark, BookmarkCheck, ExternalLink } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { formatDeadline, isDeadlineSoon, isDeadlinePassed, cn } from '@/lib/utils/format'
import type { OpportunityWithCategory, MatchCategory } from '@/types'
import { MATCH_CATEGORY_LABELS, MATCH_CATEGORY_COLORS } from '@/types'

interface OpportunityCardProps {
  opportunity: OpportunityWithCategory
  saved?: boolean
  onToggleSave?: (id: string) => void
  showMatch?: boolean
}

const FUNDING_BADGE: Record<string, { label: string; variant: 'success' | 'brand' | 'warning' | 'neutral' }> = {
  FULLY_FUNDED: { label: 'Fully Funded', variant: 'success' },
  PARTIAL_FUNDING: { label: 'Partial Funding', variant: 'brand' },
  STIPEND: { label: 'Stipend', variant: 'brand' },
  PRIZE: { label: 'Prize', variant: 'warning' },
  GRANT: { label: 'Grant', variant: 'brand' },
  NO_FUNDING: { label: 'Unpaid', variant: 'neutral' },
  UNKNOWN: { label: 'Funding TBC', variant: 'neutral' },
}

function MatchScorePill({ score, category }: { score: number; category: MatchCategory }) {
  const colorClass = MATCH_CATEGORY_COLORS[category]
  return (
    <div className={cn('flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold', colorClass)}>
      <Zap size={11} className="fill-current" />
      <span>{score}%</span>
      <span className="hidden sm:inline text-opacity-80">· {MATCH_CATEGORY_LABELS[category]}</span>
    </div>
  )
}

export function OpportunityCard({
  opportunity,
  saved = false,
  onToggleSave,
  showMatch = false,
}: OpportunityCardProps) {
  const { match } = opportunity
  const funding = FUNDING_BADGE[opportunity.fundingType] || FUNDING_BADGE.UNKNOWN
  const deadlineSoon = isDeadlineSoon(opportunity.closingDate)
  const deadlinePassed = isDeadlinePassed(opportunity.closingDate)

  return (
    <article className="card-hover group">
      <div className="p-5">
        {/* Header row */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            {/* Category icon */}
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-base flex-shrink-0"
              style={{ backgroundColor: opportunity.category.color + '15' }}
            >
              {opportunity.category.icon}
            </div>
            <div className="min-w-0">
              <p className="text-xs text-surface-500 truncate">{opportunity.category.name}</p>
              <p className="text-xs text-surface-400 truncate">{opportunity.providerName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {showMatch && match && (
              <MatchScorePill score={match.score} category={match.category} />
            )}
            {onToggleSave && (
              <button
                onClick={(e) => {
                  e.preventDefault()
                  onToggleSave(opportunity.id)
                }}
                className={cn(
                  'p-1.5 rounded-lg transition-colors',
                  saved
                    ? 'text-brand-600 bg-brand-50 hover:bg-brand-100'
                    : 'text-surface-400 hover:text-brand-600 hover:bg-brand-50'
                )}
                aria-label={saved ? 'Unsave opportunity' : 'Save opportunity'}
              >
                {saved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
              </button>
            )}
          </div>
        </div>

        {/* Title */}
        <Link href={`/opportunities/${opportunity.slug}`}>
          <h3 className="font-semibold text-surface-900 group-hover:text-brand-700 transition-colors leading-snug mb-2 line-clamp-2">
            {opportunity.title}
          </h3>
        </Link>

        {/* Description */}
        <p className="text-sm text-surface-600 leading-relaxed line-clamp-2 mb-4">
          {opportunity.shortDescription}
        </p>

        {/* Badges */}
        <div className="flex flex-wrap gap-1.5 mb-4">
          <Badge variant={funding.variant} size="sm">
            {funding.label}
          </Badge>
          {opportunity.isRemote && (
            <Badge variant="neutral" size="sm">🌐 Remote</Badge>
          )}
          {opportunity.verificationStatus === 'VERIFIED' && (
            <Badge variant="success" size="sm">✓ Verified</Badge>
          )}
          {opportunity.minEducationLevel && (
            <Badge variant="neutral" size="sm">{opportunity.minEducationLevel}</Badge>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-surface-100">
          <div className="flex items-center gap-1.5 text-xs text-surface-500">
            <Calendar size={12} />
            <span
              className={cn(
                deadlinePassed ? 'text-danger-500' : deadlineSoon ? 'text-warning-600 font-medium' : ''
              )}
            >
              {formatDeadline(opportunity.closingDate)}
            </span>
          </div>

          <Link
            href={`/opportunities/${opportunity.slug}`}
            className="text-xs font-medium text-brand-600 hover:text-brand-700 flex items-center gap-1"
          >
            View details <ExternalLink size={11} />
          </Link>
        </div>
      </div>
    </article>
  )
}
