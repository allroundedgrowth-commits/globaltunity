'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import {
  archiveAction, deleteAction, dismissDuplicateAction, resolveReportAction, restoreAction, reviewSubmissionAction, runExpiryAction, saveCategoryAction, setRoleAction, verifyAction,
  type ActionState,
} from '@/lib/admin/actions'

function useAction() {
  const router = useRouter()
  const [msg, setMsg] = useState<ActionState | null>(null)
  const [pending, start] = useTransition()
  const run = (fn: () => Promise<ActionState>, after?: (r: ActionState) => void) =>
    start(async () => {
      const r = await fn()
      setMsg(r)
      if (r.ok) { after?.(r); router.refresh() }
    })
  const note = msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-sm mt-2 ${msg.ok ? 'text-success-700' : 'text-danger-600'}`}>{msg.ok ? msg.message : msg.error}</p>
  return { run, pending, note, router }
}

export function RunExpiryButton() {
  const { run, pending, note } = useAction()
  return <div><Button variant="secondary" loading={pending} onClick={() => run(runExpiryAction)}>Run expiry now</Button>{note}</div>
}

export function VerifyPanel({ id, sourceUrl, fields }: { id: string; sourceUrl: string; fields: string[] }) {
  const { run, pending, note } = useAction()
  const [url, setUrl] = useState(sourceUrl)
  const [confirm, setConfirm] = useState(false)
  return (
    <div className="card p-5">
      <h2 className="font-semibold text-surface-900 mb-1">Verify against the official source</h2>
      <p className="text-sm text-surface-600 mb-3">Open the source page and check each of these fields: {fields.join(', ')}.</p>
      <label htmlFor="v-src" className="label">Official source page</label>
      <input id="v-src" type="url" value={url} onChange={(e) => setUrl(e.target.value)} className="input mb-3" />
      <label className="flex items-start gap-2 text-sm text-surface-700 mb-3">
        <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} className="mt-0.5 rounded border-surface-300" />
        I checked every field listed above against this page today.
      </label>
      <Button loading={pending} disabled={!confirm || !url} onClick={() => run(() => verifyAction(id, { sourceUrl: url, confirm }))}>Mark as verified</Button>
      {note}
    </div>
  )
}

export function ArchiveDelete({ id, status }: { id: string; status?: string }) {
  const { run, pending, note, router } = useAction()
  if (status === 'ARCHIVED' || status === 'EXPIRED') {
    return <div className="card p-5"><h2 className="font-semibold text-surface-900 mb-2">Archived history</h2><p className="text-sm text-surface-600 mb-3">This listing remains accessible here for review. Restoring it does not verify it.</p><Button variant="secondary" loading={pending} onClick={() => run(() => restoreAction(id))}>Restore for review</Button>{note}</div>
  }
  return (
    <div className="card p-5">
      <h2 className="font-semibold text-surface-900 mb-3">Remove</h2>
      <div className="flex gap-2">
        <Button variant="secondary" loading={pending} onClick={() => confirm('Archive this listing? Users who saved it keep their records.') && run(() => archiveAction(id))}>Archive</Button>
        <Button variant="danger" loading={pending} onClick={() => confirm('Delete permanently? This cannot be undone.') && run(() => deleteAction(id), () => router.push('/admin/opportunities'))}>Delete</Button>
      </div>
      <p className="text-xs text-surface-500 mt-2">Delete is refused while any user has saved or is tracking the listing.</p>
      {note}
    </div>
  )
}

export function ReportResolver({ id }: { id: string }) {
  const { run, pending, note } = useAction()
  const [text, setText] = useState('')
  return (
    <div className="mt-3">
      <label htmlFor={`r-${id}`} className="sr-only">Resolution note</label>
      <input id={`r-${id}`} value={text} onChange={(e) => setText(e.target.value)} placeholder="What you checked or changed" className="input mb-2" maxLength={1000} />
      <div className="flex gap-2">
        <Button size="sm" loading={pending} onClick={() => run(() => resolveReportAction(id, 'RESOLVED', text))}>Resolved</Button>
        <Button size="sm" variant="secondary" loading={pending} onClick={() => run(() => resolveReportAction(id, 'REJECTED', text))}>Not an error</Button>
      </div>
      {note}
    </div>
  )
}

export function DismissDuplicate({ k }: { k: string }) {
  const { run, pending, note } = useAction()
  return <div><Button size="sm" variant="secondary" loading={pending} onClick={() => run(() => dismissDuplicateAction(k))}>Not duplicates</Button>{note}</div>
}

export function CategoryRow({ c }: { c: { id: string | null; slug: string; name: string; icon: string | null; isActive: boolean; sortOrder: number } }) {
  const { run, pending, note } = useAction()
  const [v, setV] = useState({ slug: c.slug, name: c.name, icon: c.icon ?? '', isActive: c.isActive, sortOrder: String(c.sortOrder) })
  const p = c.id ?? 'new'
  return (
    <form className="grid grid-cols-2 md:grid-cols-6 gap-2 items-end" onSubmit={(e) => { e.preventDefault(); run(() => saveCategoryAction(c.id, v)) }}>
      <div><label htmlFor={`${p}-name`} className="text-xs text-surface-500">Name</label><input id={`${p}-name`} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} className="input py-1.5" /></div>
      <div><label htmlFor={`${p}-slug`} className="text-xs text-surface-500">Slug</label><input id={`${p}-slug`} value={v.slug} onChange={(e) => setV({ ...v, slug: e.target.value })} className="input py-1.5" /></div>
      <div><label htmlFor={`${p}-icon`} className="text-xs text-surface-500">Icon</label><input id={`${p}-icon`} value={v.icon} onChange={(e) => setV({ ...v, icon: e.target.value })} className="input py-1.5" /></div>
      <div><label htmlFor={`${p}-order`} className="text-xs text-surface-500">Order</label><input id={`${p}-order`} type="number" value={v.sortOrder} onChange={(e) => setV({ ...v, sortOrder: e.target.value })} className="input py-1.5" /></div>
      <label className="flex items-center gap-2 text-sm pb-2"><input type="checkbox" checked={v.isActive} onChange={(e) => setV({ ...v, isActive: e.target.checked })} className="rounded border-surface-300" /> Shown</label>
      <Button type="submit" size="sm" variant={c.id ? 'secondary' : 'primary'} loading={pending}>{c.id ? 'Save' : 'Add category'}</Button>
      <div className="col-span-full">{note}</div>
    </form>
  )
}

export function RoleSelect({ userId, role }: { userId: string; role: string }) {
  const { run, pending, note } = useAction()
  return (
    <div>
      <label htmlFor={`role-${userId}`} className="sr-only">Role</label>
      <select id={`role-${userId}`} defaultValue={role} disabled={pending} className="input py-1.5 w-40" onChange={(e) => run(() => setRoleAction(userId, e.target.value))}>
        <option value="USER">User</option><option value="ADMIN">Admin</option><option value="SUPER_ADMIN">Super admin</option>
      </select>
      {note}
    </div>
  )
}

export function SubmissionReview({ id }: { id: string }) {
  const { run, pending, note, router } = useAction()
  const [text, setText] = useState('')
  return (
    <div className="mt-3">
      <label htmlFor={`s-${id}`} className="sr-only">Review note</label>
      <input id={`s-${id}`} value={text} onChange={(e) => setText(e.target.value)} placeholder="Why you approve or reject" className="input mb-2" maxLength={1000} />
      <div className="flex gap-2">
        <Button size="sm" loading={pending} onClick={() => run(() => reviewSubmissionAction(id, 'APPROVED', text), (r) => { if (r.ok && r.id) router.push(`/admin/opportunities/${r.id}`) })}>Approve and publish</Button>
        <Button size="sm" variant="secondary" loading={pending} onClick={() => run(() => reviewSubmissionAction(id, 'REJECTED', text))}>Reject</Button>
      </div>
      {note}
    </div>
  )
}
