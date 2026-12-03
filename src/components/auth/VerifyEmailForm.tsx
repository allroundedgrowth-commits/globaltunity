'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/Button'
import { resendVerificationAction, verifyEmailAction } from '@/lib/auth/actions'

export function VerifyEmailForm({ token }: { token: string }) {
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()

  if (result?.ok) {
    return (
      <div className="space-y-4">
        <p role="status" className="text-sm text-success-700 bg-success-50 border border-success-100 rounded-lg px-3 py-2">{result.text}</p>
        <Link href="/dashboard" className="text-sm text-brand-600 hover:underline">Go to your dashboard</Link>
      </div>
    )
  }
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault()
      start(async () => {
        const r = await verifyEmailAction(token)
        setResult(r.ok ? { ok: true, text: r.message ?? 'Email confirmed.' } : { ok: false, text: r.error })
      })
    }}>
      {result && <p role="alert" className="text-sm text-danger-600">{result.text}</p>}
      <Button type="submit" className="w-full" loading={pending} disabled={!token}>Confirm my email</Button>
      {!token && <p className="text-sm text-surface-600">This link is missing its code. Open the link from the email again.</p>}
    </form>
  )
}

/** Shown to signed-in users whose email is not confirmed yet. */
export function VerifyEmailBanner({ email }: { email: string }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  return (
    <div className="rounded-lg border border-warning-100 bg-warning-50 px-4 py-3 text-sm text-surface-800 flex flex-wrap items-center gap-3">
      <p className="flex-1 min-w-[14rem]">
        Confirm <strong>{email}</strong> to get deadline reminders by email.
      </p>
      <Button size="sm" variant="secondary" loading={pending} onClick={() => start(async () => {
        const r = await resendVerificationAction()
        setMsg(r.ok ? { ok: true, text: r.message ?? 'Sent.' } : { ok: false, text: r.error })
      })}>Send confirmation email</Button>
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`w-full ${msg.ok ? 'text-success-700' : 'text-danger-600'}`}>{msg.text}</p>}
    </div>
  )
}
