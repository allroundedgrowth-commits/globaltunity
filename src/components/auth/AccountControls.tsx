'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/Button'
import { setEmailRemindersAction, signOutEverywhereAction } from '@/lib/auth/actions'

export function RemindersToggle({ initial, verified }: { initial: boolean; verified: boolean }) {
  const [on, setOn] = useState(initial)
  const [msg, setMsg] = useState<string | null>(null)
  const [pending, start] = useTransition()
  return (
    <div className="space-y-2">
      <label className="flex items-start gap-3 text-sm text-surface-800">
        <input type="checkbox" className="mt-0.5 h-4 w-4" checked={on} disabled={pending}
          onChange={(e) => {
            const next = e.target.checked
            setOn(next)
            start(async () => { const r = await setEmailRemindersAction(next); setMsg(r.ok ? r.message ?? null : r.error) })
          }} />
        <span>
          Email me about a week before, and again in the last two days, when a saved listing or an application I haven&rsquo;t submitted is about to close.
        </span>
      </label>
      {!verified && <p className="text-sm text-surface-600">Reminders start once you confirm your email address.</p>}
      {msg && <p role="status" className="text-sm text-success-700">{msg}</p>}
    </div>
  )
}

export function SignOutEverywhere() {
  return (
    <form action={signOutEverywhereAction} className="space-y-3">
      <p className="text-sm text-surface-700">Signs you out on every phone, computer and browser, including this one. Use it if you signed in on a shared device or think someone else has access.</p>
      <Button type="submit" variant="secondary">Sign out everywhere</Button>
    </form>
  )
}
