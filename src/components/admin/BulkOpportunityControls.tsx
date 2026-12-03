'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { bulkArchiveAction } from '@/lib/admin/actions'
import { Button } from '@/components/ui/Button'

export function BulkOpportunityControls({ ids }: { ids: string[] }) {
  const router = useRouter()
  const [selected, setSelected] = useState<string[]>([])
  const [all, setAll] = useState(false)
  const [pending, start] = useTransition()
  const [message, setMessage] = useState<string | null>(null)
  const toggleAll = (checked: boolean) => { setAll(checked); setSelected(checked ? ids : []) }
  const toggle = (id: string, checked: boolean) => setSelected((v) => checked ? [...new Set([...v, id])] : v.filter((x) => x !== id))
  if (!ids.length) return null
  return (
    <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-surface-200 bg-white px-3 py-2">
      <label className="flex items-center gap-2 text-sm text-surface-700">
        <input type="checkbox" checked={all} onChange={(e) => toggleAll(e.target.checked)} aria-label="Select all visible listings" />
        Select all visible
      </label>
      <span className="text-xs text-surface-500">{selected.length} selected</span>
      <Button size="sm" variant="danger" disabled={!selected.length || pending} loading={pending} onClick={() => {
        if (!window.confirm(`Archive ${selected.length} selected listing(s)? Users will keep their saved data, but the listings will leave public search.`)) return
        start(async () => { const r = await bulkArchiveAction(selected); setMessage(r.ok ? (r.message ?? 'Done') : r.error); if (r.ok) { setSelected([]); setAll(false); router.refresh() } })
      }}>Archive selected</Button>
      {message && <p role="status" className="text-sm text-success-700">{message}</p>}
      <SelectionContext ids={ids} selected={selected} onToggle={toggle} />
    </div>
  )
}

function SelectionContext({ ids, selected, onToggle }: { ids: string[]; selected: string[]; onToggle: (id: string, checked: boolean) => void }) {
  return <span className="sr-only">{ids.map((id) => <input key={id} aria-label={`Select listing ${id}`} type="checkbox" checked={selected.includes(id)} onChange={(e) => onToggle(id, e.target.checked)} />)}</span>
}
