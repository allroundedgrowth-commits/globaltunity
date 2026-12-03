'use client'

import { useEffect, useState } from 'react'

const KEY = 'globetunity_cookie_consent'
export function CookieConsent() {
  const [show, setShow] = useState(false)
  useEffect(() => { setShow(!document.cookie.split('; ').some((c) => c.startsWith(`${KEY}=`))) }, [])
  if (!show) return null
  const choose = (value: 'essential' | 'all') => { document.cookie = `${KEY}=${value}; Max-Age=${60 * 60 * 24 * 365}; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`; setShow(false) }
  return (
    <aside role="dialog" aria-label="Cookie choices" className="pointer-events-none fixed bottom-4 left-4 right-4 z-[60] mx-auto max-w-2xl rounded-xl border border-surface-200 bg-white p-5 shadow-xl">
      <h2 className="font-semibold text-surface-900">Your privacy</h2>
      <p className="mt-1 text-sm text-surface-600">Globetunity uses essential cookies for sign-in and language preferences. We do not use advertising cookies or sell personal data.</p>
      <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => choose('essential')} className="pointer-events-auto rounded-lg border border-surface-200 px-4 py-2 text-sm">Essential only</button><button type="button" onClick={() => choose('all')} className="pointer-events-auto rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white">Allow all</button></div>
    </aside>
  )
}
