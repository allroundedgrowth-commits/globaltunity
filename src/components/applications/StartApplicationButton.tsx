'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ClipboardList } from 'lucide-react'
import { startApplicationAction } from '@/lib/applications/actions'
import { buttonClass } from '@/components/ui/button-styles'

export function StartApplicationButton({ opportunityId, existingId }: { opportunityId: string; existingId: string | null }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  if (existingId) {
    return <a href={`/applications/${existingId}`} className={buttonClass({ variant: 'secondary' }, 'w-full')}><ClipboardList size={14} aria-hidden /> Open my application tracker</a>
  }
  return (
    <>
      <button type="button" disabled={pending} className={buttonClass({ variant: 'secondary' }, 'w-full')}
        onClick={() => start(async () => {
          const r = await startApplicationAction(opportunityId)
          if (r.ok) router.push(`/applications/${r.id}`)
          else setError(r.error)
        })}>
        <ClipboardList size={14} aria-hidden /> Track my application
      </button>
      {error && <p role="alert" className="text-xs text-danger-600">{error}</p>}
    </>
  )
}
