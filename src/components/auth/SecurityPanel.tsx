'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { beginEnrolmentAction, confirmEnrolmentAction, disableMfaAction, regenerateCodesAction, signInAgainAction } from '@/lib/auth/mfa-actions'

interface Props {
  enabled: boolean
  recoveryCodesLeft: number
  sessionHasMfa: boolean
}

function Codes({ codes }: { codes: string[] }) {
  return (
    <div className="rounded-lg border border-warning-100 bg-warning-50 p-4">
      <h3 className="font-semibold text-surface-900 mb-1">Your recovery codes</h3>
      <p className="text-sm text-surface-700 mb-3">
        Save these somewhere safe now. Each one signs you in once if you lose your phone. They will not be shown again.
      </p>
      <ul className="grid grid-cols-2 gap-1 font-mono text-sm text-surface-900" aria-label="Recovery codes">
        {codes.map((c) => <li key={c}>{c}</li>)}
      </ul>
    </div>
  )
}

export function SecurityPanel({ enabled, recoveryCodesLeft, sessionHasMfa }: Props) {
  const router = useRouter()
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [codes, setCodes] = useState<string[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  const go = (fn: () => Promise<void>) => { setError(null); start(fn) }

  if (codes && !enabled) {
    // Just turned on: show codes, then require a fresh sign-in with the second factor.
    return (
      <div className="space-y-4">
        <p role="status" className="text-sm text-success-700">Two-factor sign-in is on.</p>
        <Codes codes={codes} />
        <form action={signInAgainAction}>
          <Button type="submit">I saved them. Sign in again</Button>
        </form>
      </div>
    )
  }

  if (!enabled) {
    if (!setup) {
      return (
        <div className="space-y-3">
          <p className="text-sm text-surface-700">
            Add a second step to sign-in using an authenticator app such as Google Authenticator, Microsoft Authenticator, 1Password or Aegis.
          </p>
          {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
          <Button loading={pending} onClick={() => go(async () => {
            const r = await beginEnrolmentAction()
            if (r.ok) setSetup({ secret: r.secret, qr: r.qr })
            else setError(r.error)
          })}>Set up two-factor sign-in</Button>
        </div>
      )
    }
    return (
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault()
        go(async () => {
          const r = await confirmEnrolmentAction(code)
          if (r.ok) setCodes(r.codes)
          else setError(r.error)
        })
      }}>
        <ol className="list-decimal list-inside space-y-1 text-sm text-surface-700">
          <li>Scan this code with your authenticator app, or enter the key by hand.</li>
          <li>Type the 6-digit code the app shows.</li>
        </ol>
        {/* eslint-disable-next-line @next/next/no-img-element -- inline data: SVG generated on the server */}
        <img src={setup.qr} alt="QR code for your authenticator app" width={180} height={180} className="border border-surface-200 rounded-lg bg-white" />
        <div>
          <p className="text-xs text-surface-500">Key for manual entry</p>
          <p className="font-mono text-sm text-surface-900 break-all" data-testid="totp-secret">{setup.secret.match(/.{1,4}/g)!.join(' ')}</p>
        </div>
        <div>
          <label htmlFor="totp-code" className="label">Code from your app</label>
          <input id="totp-code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={7} className="input w-40" />
        </div>
        {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
        <Button type="submit" loading={pending} disabled={code.replace(/\s/g, '').length !== 6}>Turn on</Button>
      </form>
    )
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-surface-700">
        Two-factor sign-in is <strong>on</strong>. {recoveryCodesLeft} recovery code{recoveryCodesLeft === 1 ? '' : 's'} left.
      </p>
      {!sessionHasMfa && (
        <div className="rounded-lg border border-brand-100 bg-brand-50 p-3 text-sm text-surface-800">
          This session started before two-factor sign-in was on.
          <form action={signInAgainAction} className="inline"><button type="submit" className="ml-1 text-brand-700 underline">Sign in again</button></form> to use it.
        </div>
      )}
      {codes && <Codes codes={codes} />}

      <div className="space-y-2">
        <label htmlFor="mfa-code" className="label">Code from your app (needed for the actions below)</label>
        <input id="mfa-code" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" maxLength={20} className="input w-56" />
      </div>
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" loading={pending} disabled={!code} onClick={() => go(async () => {
          const r = await regenerateCodesAction(code)
          if (r.ok) { setCodes(r.codes); setCode(''); router.refresh() } else setError(r.error)
        })}>Make new recovery codes</Button>
      </div>

      <div className="border-t border-surface-100 pt-4 space-y-2">
        <h3 className="font-semibold text-surface-900">Turn off two-factor sign-in</h3>
        <p className="text-sm text-surface-600">Admins lose access to admin pages until it is turned on again.</p>
        <label htmlFor="mfa-pw" className="label">Your password</label>
        <input id="mfa-pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" className="input w-72" />
        <Button variant="danger" loading={pending} disabled={!code || !password} onClick={() => go(async () => {
          const r = await disableMfaAction(password, code)
          if (r.ok) { setCode(''); setPassword(''); router.refresh() } else setError(r.error)
        })}>Turn off</Button>
      </div>
      {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
    </div>
  )
}
