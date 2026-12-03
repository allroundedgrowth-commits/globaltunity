'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { bulkArchiveAction } from '@/lib/admin/actions'
import { Button } from '@/components/ui/Button'
import { VerificationBadge } from '@/components/opportunities/badges'
import type { VerificationStatus } from '@/types'

export interface AdminOpportunityRow { id: string; title: string; providerName: string; status: string; verificationStatus: string; closingDate: string | null; openReports: number; freshness: { label: string; score: number } }
export function BulkOpportunityTable({ rows }: { rows: AdminOpportunityRow[] }) {
  const router = useRouter(); const [selected, setSelected] = useState<string[]>([]); const [pending, start] = useTransition(); const [message, setMessage] = useState<string | null>(null)
  const all = rows.length > 0 && selected.length === rows.length
  const toggleAll = (checked: boolean) => setSelected(checked ? rows.map((r) => r.id) : [])
  return <>
    <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-surface-200 bg-white px-3 py-2">
      <label className="flex items-center gap-2 text-sm text-surface-700"><input type="checkbox" checked={all} onChange={(e) => toggleAll(e.target.checked)} aria-label="Select all visible listings" />Select all visible</label>
      <span className="text-xs text-surface-500">{selected.length} selected</span>
      <Button size="sm" variant="danger" disabled={!selected.length || pending} loading={pending} onClick={() => { if (!window.confirm(`Archive ${selected.length} selected listing(s)?`)) return; start(async () => { const r = await bulkArchiveAction(selected); setMessage(r.ok ? (r.message ?? 'Done') : r.error); if (r.ok) { setSelected([]); router.refresh() } }) }}>Archive selected</Button>
      {message && <p role="status" className="text-sm text-success-700">{message}</p>}
    </div>
    <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="bg-surface-50 text-left text-surface-500"><tr><th className="p-3"><span className="sr-only">Select</span></th><th className="p-3">Title</th><th className="p-3">Status</th><th className="p-3">Checking</th><th className="p-3">Freshness</th><th className="p-3">Closes</th><th className="p-3">Open reports</th></tr></thead><tbody className="divide-y divide-surface-100">{rows.map((o) => <tr key={o.id}><td className="p-3"><input type="checkbox" checked={selected.includes(o.id)} onChange={(e) => setSelected((v) => e.target.checked ? [...v, o.id] : v.filter((x) => x !== o.id))} aria-label={`Select ${o.title}`} /></td><td className="p-3"><Link href={`/admin/opportunities/${o.id}`} className="text-brand-700 hover:underline">{o.title}</Link><div className="text-xs text-surface-500">{o.providerName}</div></td><td className="p-3">{o.status}</td><td className="p-3"><VerificationBadge status={o.verificationStatus as VerificationStatus} /></td><td className="p-3"><span className={`text-xs font-medium ${o.freshness.label === 'Fresh' ? 'text-success-700' : o.freshness.label === 'Link issue' ? 'text-danger-600' : 'text-warning-600'}`}>{o.freshness.label} · {o.freshness.score}</span></td><td className="p-3 whitespace-nowrap">{o.closingDate ? o.closingDate.slice(0, 10) : '—'}</td><td className="p-3">{o.openReports || '—'}</td></tr>)}</tbody></table></div>
  </>
}
