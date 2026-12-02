'use client'

import { useState } from 'react'
import { COUNTRIES, getCountriesByRegion } from '@/lib/utils/countries'

interface BaseProps {
  name: string
  label: string
  error?: string
  hint?: string
}

export function FieldShell({ name, label, error, hint, children }: BaseProps & { children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={name} className="label">{label}</label>
      {children}
      {error ? (
        <p id={`${name}-err`} role="alert" className="mt-1 text-xs text-danger-600">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-surface-500">{hint}</p>
      ) : null}
    </div>
  )
}

const fold = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function CountrySelect({
  value, onChange, optional, ...base
}: BaseProps & { value: string; onChange: (v: string) => void; optional?: boolean }) {
  const [q, setQ] = useState('')
  const regions = [...getCountriesByRegion().entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([r, list]) => [r, list.filter((c) => !q || fold(c.name).includes(fold(q)) || c.code === q.toUpperCase() || c.code === value)] as const)
    .filter(([, list]) => list.length)
  return (
    <FieldShell {...base}>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type to filter countries"
        aria-label="Filter countries" aria-controls={base.name} className="input mb-1.5 py-1.5 text-sm" />
      <select
        id={base.name} name={base.name} value={value} onChange={(e) => onChange(e.target.value)}
        className="input" aria-invalid={!!base.error} aria-describedby={base.error ? `${base.name}-err` : undefined}
      >
        <option value="">{optional ? 'Prefer not to say' : 'Select a country'}</option>
        {regions.map(([region, list]) => (
          <optgroup key={region} label={region}>
            {list.map((c) => (
              <option key={c.code} value={c.code}>{c.name}</option>
            ))}
          </optgroup>
        ))}
      </select>
    </FieldShell>
  )
}

export function CountryMultiSelect({
  value, onChange, ...base
}: BaseProps & { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <FieldShell {...base}>
      <select
        id={base.name} multiple size={7} value={value} className="input"
        onChange={(e) => onChange([...e.target.selectedOptions].map((o) => o.value))}
      >
        {COUNTRIES.map((c) => (
          <option key={c.code} value={c.code}>{c.name}</option>
        ))}
      </select>
    </FieldShell>
  )
}

export function TextField({
  value, onChange, type = 'text', ...base
}: BaseProps & { value: string; onChange: (v: string) => void; type?: string }) {
  return (
    <FieldShell {...base}>
      <input
        id={base.name} name={base.name} type={type} value={value} onChange={(e) => onChange(e.target.value)}
        className="input" aria-invalid={!!base.error} aria-describedby={base.error ? `${base.name}-err` : undefined}
      />
    </FieldShell>
  )
}

export function SelectField({
  value, onChange, options, placeholder = 'Select…', ...base
}: BaseProps & { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; placeholder?: string }) {
  return (
    <FieldShell {...base}>
      <select id={base.name} name={base.name} value={value} onChange={(e) => onChange(e.target.value)} className="input">
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </FieldShell>
  )
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm text-surface-700 cursor-pointer">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="rounded border-surface-300 text-brand-600" />
      {label}
    </label>
  )
}
