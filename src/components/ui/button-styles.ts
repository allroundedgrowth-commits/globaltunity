// Button styles as plain classes so links can look like buttons without nesting
// a <button> inside an <a>. Usable from server and client components.

import { cn } from '@/lib/utils/format'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'link' | 'inverse' | 'inverse-ghost'
export type ButtonSize = 'sm' | 'md' | 'lg'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-800 focus-visible:ring-brand-500',
  secondary: 'bg-white text-surface-700 border border-surface-200 hover:bg-surface-50 focus-visible:ring-brand-500',
  ghost: 'text-surface-600 hover:bg-surface-100 hover:text-surface-900 focus-visible:ring-brand-500',
  danger: 'bg-danger-600 text-white hover:bg-danger-700 focus-visible:ring-danger-500',
  link: 'text-brand-600 hover:text-brand-700 underline-offset-4 hover:underline focus-visible:ring-brand-500',
  // For dark or brand-coloured backgrounds.
  inverse: 'bg-white text-brand-700 font-semibold hover:bg-brand-50 shadow-sm focus-visible:ring-white focus-visible:ring-offset-brand-900',
  'inverse-ghost': 'text-white border border-white/30 hover:bg-white/10 focus-visible:ring-white focus-visible:ring-offset-brand-900',
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs gap-1.5',
  md: 'px-5 py-2.5 text-sm gap-2',
  lg: 'px-6 py-3 text-base gap-2',
}

export function buttonClass(
  { variant = 'primary', size = 'md' }: { variant?: ButtonVariant; size?: ButtonSize } = {},
  className?: string,
) {
  return cn(
    'inline-flex items-center justify-center font-medium rounded-lg transition-colors duration-150',
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
    'disabled:opacity-50 disabled:cursor-not-allowed',
    VARIANTS[variant],
    SIZES[size],
    className,
  )
}
