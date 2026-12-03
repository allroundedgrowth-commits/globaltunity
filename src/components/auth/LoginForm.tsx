'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { loginAction } from '@/lib/auth/actions'

export interface LoginLabels { email: string; password: string; code: string; codeHint: string; signIn: string; verifyAndSignIn: string }
const EN: LoginLabels = { email: 'Email', password: 'Password', code: 'Authentication code', codeHint: '6-digit code from your authenticator app, or a recovery code like abcd-efgh.', signIn: 'Sign in', verifyAndSignIn: 'Verify and sign in' }

export function LoginForm({ redirectTo, labels = EN }: { redirectTo: string; labels?: LoginLabels }) {
  const [needsCode, setNeedsCode] = useState(false)
  const [error, setError] = useState<{ message: string; field?: string } | null>(null)
  const [pending, start] = useTransition()

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const values = { email: String(d.get('email') ?? ''), password: String(d.get('password') ?? ''), code: String(d.get('code') ?? '') }
    setError(null)
    start(async () => {
      const r = await loginAction(values, redirectTo)
      if (!r.ok) {
        if (r.needsCode) setNeedsCode(true)
        setError({ message: r.error, field: r.field })
      }
    })
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Input name="email" label={labels.email} type="email" autoComplete="email" required />
      <Input name="password" label={labels.password} type="password" autoComplete="current-password" required />
      {needsCode && (
        <Input name="code" label={labels.code} inputMode="text" autoComplete="one-time-code" autoFocus
          hint={labels.codeHint}
          error={error?.field === 'code' ? error.message : undefined} />
      )}
      {error && error.field !== 'code' && (
        <p role="alert" className="text-sm text-danger-600 bg-danger-50 border border-danger-100 rounded-lg px-3 py-2">{error.message}</p>
      )}
      <Button type="submit" className="w-full" loading={pending}>{needsCode ? labels.verifyAndSignIn : labels.signIn}</Button>
    </form>
  )
}
