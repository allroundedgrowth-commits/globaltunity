'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/Button'
import { changePasswordAction } from '@/lib/auth/actions'

export function ChangePasswordForm({ needsCode }: { needsCode: boolean }) {
  const empty = { current: '', password: '', confirm: '', code: '' }
  const [v, setV] = useState(empty)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [pending, start] = useTransition()
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value })

  return (
    <form className="space-y-3" onSubmit={(e) => {
      e.preventDefault()
      setError(null)
      setDone(false)
      start(async () => {
        const r = await changePasswordAction(needsCode ? v : { ...v, code: undefined })
        if (r.ok) { setDone(true); setV(empty) } else setError(r.error)
      })
    }}>
      <div>
        <label htmlFor="cp-current" className="label">Current password</label>
        <input id="cp-current" type="password" value={v.current} onChange={set('current')} className="input" autoComplete="current-password" required />
      </div>
      <div>
        <label htmlFor="cp-new" className="label">New password</label>
        <input id="cp-new" type="password" value={v.password} onChange={set('password')} className="input" autoComplete="new-password" minLength={8} maxLength={72} required aria-describedby="cp-new-hint" />
        <p id="cp-new-hint" className="mt-1 text-xs text-surface-500">At least 8 characters.</p>
      </div>
      <div>
        <label htmlFor="cp-confirm" className="label">Confirm new password</label>
        <input id="cp-confirm" type="password" value={v.confirm} onChange={set('confirm')} className="input" autoComplete="new-password" required />
      </div>
      {needsCode && (
        <div>
          <label htmlFor="cp-code" className="label">Authentication code</label>
          <input id="cp-code" value={v.code} onChange={set('code')} className="input" inputMode="numeric" autoComplete="one-time-code" required />
        </div>
      )}
      {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
      {done && <p role="status" className="text-sm text-success-700">Password changed. Any unused reset links no longer work.</p>}
      <Button type="submit" loading={pending}>Change password</Button>
    </form>
  )
}
