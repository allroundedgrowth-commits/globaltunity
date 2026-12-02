'use client'

import { useState, useTransition } from 'react'
import { Bookmark, BookmarkCheck } from 'lucide-react'
import { toggleSaveAction } from '@/lib/opportunities/actions'

export function SaveButton({ opportunityId, initialSaved }: { opportunityId: string; initialSaved: boolean }) {
  const [saved, setSaved] = useState(initialSaved)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  function toggle() {
    setError(null)
    start(async () => {
      const res = await toggleSaveAction(opportunityId)
      if (res.ok) setSaved(res.saved)
      else setError(res.error)
    })
  }

  return (
    <>
      <button type="button" onClick={toggle} disabled={pending} aria-pressed={saved} className="btn-secondary w-full justify-center text-sm">
        {saved ? <BookmarkCheck size={14} aria-hidden /> : <Bookmark size={14} aria-hidden />}
        {saved ? 'Saved (click to remove)' : 'Save opportunity'}
      </button>
      {error && <p role="alert" className="text-xs text-danger-600 mt-2">{error}</p>}
    </>
  )
}
