'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { deleteApplicationAction, saveChecklistAction, saveDetailsAction, updateStatusAction } from '@/lib/applications/actions'
import { newItemId, progress, STATUSES } from '@/lib/applications/logic'
import { APPLICATION_STATUS_LABELS, type ApplicationStatus, type ChecklistItem } from '@/types'

interface Props {
  id: string
  status: ApplicationStatus
  checklist: ChecklistItem[]
  notes: string
  deadline: string
  submittedAt: string
  decisionAt: string
}

export function ApplicationEditor(p: Props) {
  const router = useRouter()
  const [status, setStatus] = useState(p.status)
  const [items, setItems] = useState(p.checklist)
  const [draft, setDraft] = useState('')
  const [details, setDetails] = useState({ notes: p.notes, deadline: p.deadline, submittedAt: p.submittedAt, decisionAt: p.decisionAt })
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, ok: string) =>
    start(async () => {
      const r = await fn()
      setMsg(r.ok ? { ok: true, text: ok } : { ok: false, text: r.error ?? 'Could not save' })
      if (r.ok) router.refresh()
    })

  const saveItems = (next: ChecklistItem[]) => {
    setItems(next)
    run(() => saveChecklistAction(p.id, next), 'Checklist saved')
  }

  return (
    <div className="space-y-5">
      <section className="card p-5">
        <label htmlFor="status" className="label">Status</label>
        <div className="flex gap-2">
          <select id="status" value={status} className="input" disabled={pending}
            onChange={(e) => {
              const s = e.target.value as ApplicationStatus
              setStatus(s)
              run(() => updateStatusAction(p.id, s), `Status set to ${APPLICATION_STATUS_LABELS[s]}`)
            }}>
            {STATUSES.map((s) => <option key={s} value={s}>{APPLICATION_STATUS_LABELS[s]}</option>)}
          </select>
        </div>
        <p className="text-xs text-surface-500 mt-2">Moving to Applied or later records today as the submission date if none is set.</p>
      </section>

      <section className="card p-5">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-semibold text-surface-900">Checklist</h2>
          <span className="text-sm text-surface-600">{progress(items)}% done</span>
        </div>
        <div className="h-1.5 rounded-full bg-surface-100 mb-4" role="progressbar" aria-valuenow={progress(items)} aria-valuemin={0} aria-valuemax={100} aria-label="Checklist progress">
          <div className="h-full rounded-full bg-brand-600" style={{ width: `${progress(items)}%` }} />
        </div>
        <ul className="space-y-2">
          {items.map((it) => (
            <li key={it.id} className="flex items-start gap-2 group">
              <input id={`c-${it.id}`} type="checkbox" checked={it.done} className="mt-1 rounded border-surface-300"
                onChange={() => saveItems(items.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)))} />
              <label htmlFor={`c-${it.id}`} className={`flex-1 text-sm ${it.done ? 'line-through text-surface-400' : 'text-surface-800'}`}>
                {it.label}
                {it.source === 'listing' && <span className="ml-1 text-[11px] text-surface-400">(from the listing)</span>}
              </label>
              <button type="button" aria-label={`Remove ${it.label}`} className="text-surface-400 hover:text-danger-600"
                onClick={() => saveItems(items.filter((x) => x.id !== it.id))}>
                <Trash2 size={14} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <form className="flex gap-2 mt-3" onSubmit={(e) => {
          e.preventDefault()
          const label = draft.trim()
          if (!label) return
          setDraft('')
          saveItems([...items, { id: newItemId(), label, done: false, source: 'user' }])
        }}>
          <label htmlFor="new-item" className="sr-only">New checklist item</label>
          <input id="new-item" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={200} placeholder="Add an item, e.g. Ask Dr Mensah for a reference" className="input flex-1 py-2" />
          <Button type="submit" variant="secondary" size="sm" disabled={!draft.trim()}><Plus size={14} aria-hidden /> Add</Button>
        </form>
      </section>

      <form className="card p-5 space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => saveDetailsAction(p.id, details), 'Details saved') }}>
        <h2 className="font-semibold text-surface-900">Dates and notes</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          {([['deadline', 'My deadline'], ['submittedAt', 'Submitted on'], ['decisionAt', 'Decision on']] as const).map(([k, l]) => (
            <div key={k}>
              <label htmlFor={k} className="label">{l}</label>
              <input id={k} type="date" value={details[k]} onChange={(e) => setDetails({ ...details, [k]: e.target.value })} className="input" />
            </div>
          ))}
        </div>
        <p className="text-xs text-surface-500">Set your own deadline if it differs from the listing, for example a course-specific date.</p>
        <div>
          <label htmlFor="notes" className="label">Notes</label>
          <textarea id="notes" rows={5} maxLength={5000} value={details.notes} onChange={(e) => setDetails({ ...details, notes: e.target.value })} className="input" />
        </div>
        <Button type="submit" loading={pending}>Save details</Button>
      </form>

      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-sm ${msg.ok ? 'text-success-700' : 'text-danger-600'}`}>{msg.text}</p>}

      <button type="button" className="text-sm text-danger-600 hover:underline"
        onClick={() => {
          if (!confirm('Stop tracking this application? Your checklist and notes will be deleted.')) return
          start(async () => { const r = await deleteApplicationAction(p.id); if (r.ok) router.push('/applications') })
        }}>
        Stop tracking this application
      </button>
    </div>
  )
}
