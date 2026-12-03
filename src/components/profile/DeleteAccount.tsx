'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/Button'
import { deleteAccountAction } from '@/lib/auth/actions'

export function DeleteAccount({ hasPassword = true }: { hasPassword?: boolean }) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  return (
    <form className="space-y-3" onSubmit={(e) => {
      e.preventDefault()
      setError(null)
      start(async () => { const r = await deleteAccountAction({ password, confirm }); if (!r.ok) setError(r.error) })
    }}>
      <p className="text-sm text-surface-600">This permanently deletes your profile, saved opportunities, applications, notes, documents and reports. It cannot be undone.</p>
      <div>
        <label htmlFor="del-confirm" className="label">Type DELETE to confirm</label>
        <input id="del-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="input" autoComplete="off" />
      </div>
      {hasPassword && (
        <div>
          <label htmlFor="del-pw" className="label">Your password</label>
          <input id="del-pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input" autoComplete="current-password" />
        </div>
      )}
      {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
      <Button type="submit" variant="danger" loading={pending} disabled={confirm !== 'DELETE' || (hasPassword && !password)}>Delete my account</Button>
    </form>
  )
}
