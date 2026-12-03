import Link from 'next/link'
import { Calendar } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { formatCurrency } from '@/lib/utils/format'
import { UsdEquivalent } from './UsdEquivalent'
import { FUNDING_TYPE_LABELS, type MatchResult, type OpportunityWithCategory } from '@/types'
import { CycleBadge, VerificationBadge } from './badges'
import { LocalDateTime } from './LocalDateTime'
import { MatchChip } from './MatchScore'

const FUNDING_VARIANT: Record<string, 'success' | 'brand' | 'warning' | 'neutral'> = {
  FULLY_FUNDED: 'success', PARTIAL_FUNDING: 'brand', STIPEND: 'brand', GRANT: 'brand', PRIZE: 'warning', NO_FUNDING: 'neutral', UNKNOWN: 'neutral',
}

export function OpportunityCard({ opportunity: o, timeZone }: { opportunity: OpportunityWithCategory & { match?: MatchResult }; timeZone?: string }) {
  const funding = o.fundingType === 'UNKNOWN' ? 'Funding not stated' : FUNDING_TYPE_LABELS[o.fundingType]
  return (
    <article className="card-hover group flex flex-col">
      <div className="p-5 flex flex-col flex-1">
        <div className="flex items-start gap-2 mb-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-base flex-shrink-0 bg-surface-100" aria-hidden>
            {o.category.icon}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-surface-500 truncate">{o.category.name}</p>
            <p className="text-xs text-surface-500 truncate">{o.providerName}</p>
          </div>
        </div>

        <h3 className="font-semibold text-surface-900 group-hover:text-brand-700 transition-colors leading-snug mb-2 line-clamp-2">
          {/* The whole card is clickable through this link's ::after overlay. */}
          <Link href={`/opportunities/${o.slug}`} className="after:absolute after:inset-0 focus:outline-none focus-visible:underline">
            {o.title}
          </Link>
        </h3>
        <p className="text-sm text-surface-600 leading-relaxed line-clamp-3 mb-4">{o.shortDescription}</p>

        <div className="flex flex-wrap gap-1.5 mb-4 mt-auto">
          {o.match && <MatchChip match={o.match} />}
          <VerificationBadge status={o.verificationStatus} />
          <Badge variant={FUNDING_VARIANT[o.fundingType]} size="sm">
            {/* One element, so the flex badge keeps the amount and dollar figure on one line. */}
            <span>
              {funding}
              {o.fundingAmount ? ` · ${formatCurrency(o.fundingAmount, o.fundingCurrency)}` : ''}
              {o.fundingAmount ? <UsdEquivalent amount={o.fundingAmount} currency={o.fundingCurrency} /> : null}
            </span>
          </Badge>
          {o.isRemote && <Badge variant="neutral" size="sm">Remote</Badge>}
          {o.isInPerson && !o.isRemote && <Badge variant="neutral" size="sm">In person</Badge>}
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-surface-100 text-xs">
          <CycleBadge cycle={o.applicationCycle} />
          <span className="flex items-center gap-1 text-surface-600">
            <Calendar size={12} aria-hidden />
            {o.closingDate ? <LocalDateTime iso={o.closingDate.toISOString()} timeZone={timeZone} withTime={false} relative /> : 'Deadline not stated'}
          </span>
        </div>
      </div>
    </article>
  )
}
