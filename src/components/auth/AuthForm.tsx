'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import type { ActionResult } from '@/lib/auth/actions'

export interface AuthField {
  name: string
  label: string
  type?: string
  autoComplete?: string
  hint?: string
  minLength?: number
}

interface Props {
  fields: AuthField[]
  submitLabel: string
  action: (values: Record<string, string>) => Promise<ActionResult>
  hidden?: Record<string, string>
  onSuccess?: () => void
}

export function AuthForm({ fields, submitLabel, action, hidden = {}, onSuccess }: Props) {
  const [error, setError] = useState<{ message: string; field?: string } | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [pending, start] = useTransition()

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const values: Record<string, string> = { ...hidden }
    for (const f of fields) values[f.name] = String(data.get(f.name) ?? '')

    setError(null)
    setMessage(null)
    start(async () => {
      const res = await action(values)
      if (res.ok) {
        setMessage(res.message ?? null)
        onSuccess?.()
      } else {
        setError({ message: res.error, field: res.field })
      }
    })
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {fields.map((f) => (
        <Input
          key={f.name}
          name={f.name}
          label={f.label}
          type={f.type ?? 'text'}
          autoComplete={f.autoComplete}
          hint={f.hint}
          required
          error={error?.field === f.name ? error.message : undefined}
        />
      ))}

      {error && !error.field && (
        <p role="alert" className="text-sm text-danger-600 bg-danger-50 border border-danger-100 rounded-lg px-3 py-2">
          {error.message}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm text-success-700 bg-success-50 border border-success-100 rounded-lg px-3 py-2">
          {message}
        </p>
      )}

      <Button type="submit" className="w-full" loading={pending}>
        {submitLabel}
      </Button>
    </form>
  )
}
