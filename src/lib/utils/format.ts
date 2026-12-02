// Formatting utilities

import { format, formatDistanceToNow, isPast, isFuture } from 'date-fns'

export function formatDate(date: Date | string | null): string {
  if (!date) return 'TBC'
  const d = typeof date === 'string' ? new Date(date) : date
  return format(d, 'dd MMM yyyy')
}

export function formatDeadline(date: Date | string | null): string {
  if (!date) return 'Open — no deadline'
  const d = typeof date === 'string' ? new Date(date) : date
  if (isPast(d)) return 'Deadline passed'
  const distance = formatDistanceToNow(d, { addSuffix: true })
  return `Closes ${distance} · ${format(d, 'dd MMM yyyy')}`
}

export function isDeadlineSoon(date: Date | string | null): boolean {
  if (!date) return false
  const d = typeof date === 'string' ? new Date(date) : date
  if (isPast(d)) return false
  const diff = d.getTime() - Date.now()
  return diff < 14 * 24 * 60 * 60 * 1000 // 14 days
}

export function isDeadlinePassed(date: Date | string | null): boolean {
  if (!date) return false
  const d = typeof date === 'string' ? new Date(date) : date
  return isPast(d)
}

export function formatCurrency(
  amount: number | null,
  currency: string | null = 'USD'
): string {
  if (!amount) return ''
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: 0,
    }).format(amount)
  } catch {
    return `${currency} ${amount.toLocaleString()}`
  }
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function truncate(text: string, maxLength = 150): string {
  if (text.length <= maxLength) return text
  return text.slice(0, maxLength).trim() + '…'
}

export function cn(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(' ')
}
