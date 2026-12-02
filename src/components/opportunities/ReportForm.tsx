'use client'

import { useState, useTransition } from 'react'
import { Flag } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { reportInaccuracyAction } from '@/lib/opportunities/actions'

export function ReportForm({ opportunityId }: { opportunityId: string }) {
  const [open, setOpen] = useState(false)
  const [type, setType] = useState('DEADLINE')
  const [message, setMessage] = useState('')
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()

  if (result?.ok) return <p role="status" className="text-sm text-success-700">{result.text}</p>
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-xs text-surface-500 hover:text-danger-600 inline-flex items-center gap-1">
        <Flag size={12} aria-hidden /> Report incorrect information
      </button>
    )
  }
  return (
    <form className="space-y-2" onSubmit={(e) => {
      e.preventDefault()
      start(async () => {
        const r = await reportInaccuracyAction(opportunityId, { type, message })
        setResult(r.ok ? { ok: true, text: 'Thank you. An administrator will check this listing.' } : { ok: false, text: r.error })
      })
    }}>
      <label htmlFor="rep-type" className="label">What is wrong?</label>
      <select id="rep-type" value={type} onChange={(e) => setType(e.target.value)} className="input">
        <option value="DEADLINE">Deadline</option><option value="ELIGIBILITY">Eligibility</option>
        <option value="LINK">Broken or wrong link</option><option value="FUNDING">Funding</option><option value="OTHER">Other</option>
      </select>
      <label htmlFor="rep-msg" className="label">Details</label>
      <textarea id="rep-msg" rows={3} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} className="input"
        placeholder="What does the official source say? A link helps." />
      {result && !result.ok && <p role="alert" className="text-xs text-danger-600">{result.text}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={pending} disabled={message.trim().length < 10}>Send report</Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  )
}
