'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { bulkArchiveAction, bulkFeaturedAction, bulkRestoreAction, type ActionState } from '@/lib/admin/actions'
import { Button } from '@/components/ui/Button'
import { VerificationBadge } from '@/components/opportunities/badges'
import type { VerificationStatus } from '@/types'

export interface AdminOpportunityRow {
  id: string
  slug: string
  title: string
  providerName: string
  categoryName: string
  status: string
  verificationStatus: string
  closingDate: string | null
  openReports: number
  freshness: { label: string; score: number }
  sourceUrl: string | null
  isFeatured: boolean
}

export function BulkOpportunityTable({ rows }: { rows: AdminOpportunityRow[] }) {
  const router = useRouter()
  const [selected, setSelected] = useState<string[]>([])
  const [pending, start] = useTransition()
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const all = rows.length > 0 && selected.length === rows.length
  const toggleAll = (checked: boolean) => setSelected(checked ? rows.map((row) => row.id) : [])
  const run = (action: () => Promise<ActionState>, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return
    setMessage(null)
    start(async () => {
      const result = await action()
      setMessage({ ok: result.ok, text: result.ok ? result.message ?? 'Done' : result.error })
      if (result.ok) { setSelected([]); router.refresh() }
    })
  }

  return <>
    <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-surface-200 bg-white px-3 py-2">
      <label className="flex items-center gap-2 text-sm text-surface-700"><input type="checkbox" checked={all} onChange={(e) => toggleAll(e.target.checked)} aria-label="Select all visible listings" />Select all visible</label>
      <span className="mr-2 text-xs text-surface-500">{selected.length} selected</span>
      <Button size="sm" variant="danger" disabled={!selected.length || pending} loading={pending} onClick={() => run(() => bulkArchiveAction(selected), `Archive ${selected.length} selected listing(s)?`)}>Archive</Button>
      <Button size="sm" variant="secondary" disabled={!selected.length || pending} onClick={() => run(() => bulkRestoreAction(selected))}>Restore for review</Button>
      <Button size="sm" variant="secondary" disabled={!selected.length || pending} onClick={() => run(() => bulkFeaturedAction(selected, true))}>Feature</Button>
      <Button size="sm" variant="secondary" disabled={!selected.length || pending} onClick={() => run(() => bulkFeaturedAction(selected, false))}>Unfeature</Button>
      {message && <p role={message.ok ? 'status' : 'alert'} className={`text-sm ${message.ok ? 'text-success-700' : 'text-danger-600'}`}>{message.text}</p>}
    </div>
    {rows.length === 0 ? <div className="card p-8 text-center text-sm text-surface-600">No opportunities match these filters.</div> : (
      <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="bg-surface-50 text-left text-surface-500"><tr><th className="p-3"><span className="sr-only">Select</span></th><th className="p-3">Opportunity</th><th className="p-3">Lifecycle</th><th className="p-3">Checking</th><th className="p-3">Freshness</th><th className="p-3">Closes</th><th className="p-3">Reports</th><th className="p-3">Actions</th></tr></thead>
        <tbody className="divide-y divide-surface-100">{rows.map((o) => <tr key={o.id} className="align-top"><td className="p-3"><input type="checkbox" checked={selected.includes(o.id)} onChange={(e) => setSelected((value) => e.target.checked ? [...value, o.id] : value.filter((id) => id !== o.id))} aria-label={`Select ${o.title}`} /></td>
          <td className="p-3 min-w-64"><Link href={`/admin/opportunities/${o.id}`} className="font-medium text-brand-700 hover:underline">{o.title}</Link><div className="text-xs text-surface-500">{o.providerName} · {o.categoryName}{o.isFeatured ? ' · Featured' : ''}</div></td>
          <td className="p-3">{o.status}</td><td className="p-3"><VerificationBadge status={o.verificationStatus as VerificationStatus} /></td>
          <td className="p-3"><span className={`text-xs font-medium ${o.freshness.label === 'Fresh' ? 'text-success-700' : o.freshness.label === 'Link issue' ? 'text-danger-600' : 'text-warning-600'}`}>{o.freshness.label} · {o.freshness.score}</span></td>
          <td className="p-3 whitespace-nowrap">{o.closingDate ? o.closingDate.slice(0, 10) : '—'}</td><td className="p-3">{o.openReports || '—'}</td>
          <td className="p-3 min-w-44"><div className="flex flex-wrap gap-x-3 gap-y-1 text-xs"><Link href={`/admin/opportunities/${o.id}`} className="text-brand-700 hover:underline">Edit</Link><Link href={`/admin/opportunities/${o.id}/preview`} className="text-brand-700 hover:underline">Applicant preview</Link>{o.status === 'ACTIVE' && <Link href={`/opportunities/${o.slug}`} target="_blank" className="text-brand-700 hover:underline">Public page</Link>}{o.sourceUrl && <a href={o.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-brand-700 hover:underline">Source</a>}</div></td>
        </tr>)}</tbody></table></div>
    )}
  </>
}
