'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { checkLinksAction, markStillCorrectAction } from '@/lib/curation/actions'

/** "I read the official page today and nothing changed." Needs the box ticked (spec 14 R2.1). */
export function StillCorrect({ id, title }: { id: string; title: string }) {
  const [confirm, setConfirm] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  if (msg?.ok) return <p role="status" className="text-xs text-success-700">{msg.text}</p>
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-1.5 text-xs text-surface-700">
        <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} className="rounded border-surface-300" aria-label={`I read the official page for ${title} today and nothing changed`} />
        Read today, nothing changed
      </label>
      <Button size="sm" variant="secondary" disabled={!confirm} loading={pending} aria-label={`Mark ${title} as still correct`}
        onClick={() => start(async () => {
          const r = await markStillCorrectAction(id, { confirm })
          // No refresh here: the item would leave the queue and take this confirmation with it.
          // The queue is up to date the next time the desk loads.
          setMsg(r.ok ? { ok: true, text: r.message } : { ok: false, text: r.error })
        })}>Still correct</Button>
      {msg && !msg.ok && <p role="alert" className="text-xs text-danger-600 w-full">{msg.text}</p>}
    </div>
  )
}

export function CheckLinksButton() {
  const router = useRouter()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  return (
    <div>
      <Button variant="secondary" loading={pending} onClick={() => start(async () => {
        const r = await checkLinksAction()
        setMsg(r.ok ? { ok: true, text: r.message } : { ok: false, text: r.error })
        if (r.ok) router.refresh()
      })}>Check 20 links now</Button>
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-sm mt-2 ${msg.ok ? 'text-success-700' : 'text-danger-600'}`}>{msg.text}</p>}
    </div>
  )
}
