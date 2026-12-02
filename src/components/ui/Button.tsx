'use client'

import { Loader2 } from 'lucide-react'
import { buttonClass, type ButtonSize, type ButtonVariant } from './button-styles'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  children: React.ReactNode
}

export function Button({ variant = 'primary', size = 'md', loading = false, children, className, disabled, ...props }: ButtonProps) {
  return (
    <button className={buttonClass({ variant, size }, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading && <Loader2 className="animate-spin" size={14} aria-hidden />}
      {children}
    </button>
  )
}
