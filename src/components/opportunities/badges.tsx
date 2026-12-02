import { ShieldCheck, ShieldQuestion, ShieldAlert, CircleDot, CircleSlash, RefreshCw, HelpCircle } from 'lucide-react'
import { cn } from '@/lib/utils/format'
import { APPLICATION_CYCLE_LABELS, VERIFICATION_LABELS, type ApplicationCycle, type VerificationStatus } from '@/types'

// Status is always shown as icon + text, never by colour alone (ui-ux steering).

const VERIFY_STYLE: Record<VerificationStatus, { cls: string; Icon: typeof ShieldCheck }> = {
  VERIFIED: { cls: 'bg-success-50 text-success-700 border-success-100', Icon: ShieldCheck },
  PENDING: { cls: 'bg-brand-50 text-brand-700 border-brand-100', Icon: ShieldQuestion },
  UNVERIFIED: { cls: 'bg-warning-50 text-warning-600 border-warning-100', Icon: ShieldAlert },
  EXPIRED: { cls: 'bg-surface-100 text-surface-600 border-surface-200', Icon: ShieldAlert },
  ARCHIVED: { cls: 'bg-surface-100 text-surface-600 border-surface-200', Icon: ShieldAlert },
}

const VERIFY_HELP: Record<VerificationStatus, string> = {
  VERIFIED: 'An administrator confirmed these details against the official source.',
  PENDING: 'Details were taken from the official source and are waiting for an administrator to confirm them.',
  UNVERIFIED: 'Not checked against the official source yet. Confirm every detail on the official site.',
  EXPIRED: 'The closing date has passed.',
  ARCHIVED: 'No longer listed.',
}

export function VerificationBadge({ status, size = 'sm' }: { status: VerificationStatus; size?: 'sm' | 'md' }) {
  const { cls, Icon } = VERIFY_STYLE[status]
  return (
    <span title={VERIFY_HELP[status]} className={cn('inline-flex items-center gap-1 rounded-full border font-medium', cls, size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm')}>
      <Icon size={size === 'sm' ? 11 : 14} aria-hidden />
      {VERIFICATION_LABELS[status]}
    </span>
  )
}

export const verificationHelp = (s: VerificationStatus) => VERIFY_HELP[s]

const CYCLE_STYLE: Record<ApplicationCycle, { cls: string; Icon: typeof CircleDot }> = {
  OPEN: { cls: 'text-success-700', Icon: CircleDot },
  ROLLING: { cls: 'text-success-700', Icon: RefreshCw },
  CLOSED: { cls: 'text-surface-500', Icon: CircleSlash },
  UNKNOWN: { cls: 'text-surface-500', Icon: HelpCircle },
}

export function CycleBadge({ cycle }: { cycle: ApplicationCycle }) {
  const { cls, Icon } = CYCLE_STYLE[cycle]
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs font-medium', cls)}>
      <Icon size={12} aria-hidden />
      {APPLICATION_CYCLE_LABELS[cycle]}
    </span>
  )
}
