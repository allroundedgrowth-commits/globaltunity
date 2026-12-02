import { cn } from '@/lib/utils/format'

interface BadgeProps {
  children: React.ReactNode
  variant?: 'brand' | 'success' | 'warning' | 'danger' | 'neutral' | 'accent'
  size?: 'sm' | 'md'
  className?: string
}

export function Badge({ children, variant = 'neutral', size = 'md', className }: BadgeProps) {
  const variants = {
    brand: 'bg-brand-50 text-brand-700 border border-brand-100',
    success: 'bg-success-50 text-success-700 border border-success-100',
    warning: 'bg-warning-50 text-warning-600 border border-warning-100',
    danger: 'bg-danger-50 text-danger-600 border border-danger-100',
    neutral: 'bg-surface-100 text-surface-600 border border-surface-200',
    accent: 'bg-accent-50 text-accent-700 border border-accent-100',
  }

  const sizes = {
    sm: 'px-1.5 py-0.5 text-xs',
    md: 'px-2.5 py-1 text-xs',
  }

  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full font-medium', variants[variant], sizes[size], className)}>
      {children}
    </span>
  )
}
