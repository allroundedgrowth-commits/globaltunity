'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { LOCALES, LOCALE_NAMES, type Locale } from '@/lib/i18n'
import { setLocaleAction } from '@/lib/locale-actions'

export function LanguageSwitcher({ locale, label, light = false }: { locale: Locale; label: string; light?: boolean }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <label className={`flex items-center gap-2 text-xs ${light ? 'text-surface-600' : ''}`}>
      <span>{label}</span>
      <select value={locale} disabled={pending} className={light ? 'rounded-md bg-white border border-surface-300 text-surface-800 px-2 py-1' : 'rounded-md bg-surface-900 border border-surface-700 text-surface-200 px-2 py-1'}
        onChange={(e) => { const next = e.target.value; start(async () => { await setLocaleAction(next); router.refresh() }) }}>
        {LOCALES.map((l) => <option key={l} value={l} lang={l}>{LOCALE_NAMES[l]}</option>)}
      </select>
    </label>
  )
}
