'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { addFeedAction, deleteFeedAction, refreshFeedAction, setFeedEnabledAction, setFeedItemStatusAction } from '@/lib/feeds/actions'

type Msg = { ok: boolean; text: string } | null
function useRun() {
  const router = useRouter()
  const [msg, setMsg] = useState<Msg>(null)
  const [pending, start] = useTransition()
  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>, after?: () => void) => start(async () => {
    const r = await fn()
    setMsg(r.ok ? (r.message ? { ok: true, text: r.message } : null) : { ok: false, text: r.error ?? 'Failed' })
    if (r.ok) { after?.(); router.refresh() }
  })
  return { msg, pending, run }
}
const Note = ({ m }: { m: Msg }) => (m ? <p role={m.ok ? 'status' : 'alert'} className={`text-sm ${m.ok ? 'text-success-700' : 'text-danger-600'}`}>{m.text}</p> : null)

export function AddFeedForm({ categories }: { categories: { slug: string; name: string }[] }) {
  const empty = { name: '', url: 'https://', categorySlug: '', permission: '' }
  const [v, setV] = useState(empty)
  const { msg, pending, run } = useRun()
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => addFeedAction(v), () => setV(empty)) }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label htmlFor="feed-name" className="label">Name</label><input id="feed-name" className="input" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} required maxLength={100} /></div>
        <div><label htmlFor="feed-url" className="label">Feed address (RSS or Atom)</label><input id="feed-url" type="url" className="input" value={v.url} onChange={(e) => setV({ ...v, url: e.target.value })} required maxLength={500} /></div>
      </div>
      <div>
        <label htmlFor="feed-cat" className="label">Suggested category (optional)</label>
        <select id="feed-cat" className="input" value={v.categorySlug} onChange={(e) => setV({ ...v, categorySlug: e.target.value })}>
          <option value="">None</option>
          {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="feed-perm" className="label">How is reuse of this feed allowed?</label>
        <textarea id="feed-perm" className="input min-h-20" value={v.permission} onChange={(e) => setV({ ...v, permission: e.target.value })} required maxLength={500}
          placeholder="e.g. Published for syndication on the provider's news page; or: written agreement with the provider, 2026-12-03" />
        <p className="mt-1 text-xs text-surface-500">Only add feeds whose owners allow reuse. Scraping sites that have not authorised it is not allowed.</p>
      </div>
      <Note m={msg} />
      <Button type="submit" loading={pending}>Add feed</Button>
    </form>
  )
}

export function FeedRowControls({ id, name, enabled }: { id: string; name: string; enabled: boolean }) {
  const { msg, pending, run } = useRun()
  return (
    <div className="flex flex-wrap gap-2 items-center">
      <Button size="sm" variant="secondary" loading={pending} onClick={() => run(() => refreshFeedAction(id))}>Fetch {name} now</Button>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setFeedEnabledAction(id, !enabled))}>{enabled ? `Pause ${name}` : `Resume ${name}`}</Button>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => { if (confirm(`Delete ${name} and its queued items?`)) run(() => deleteFeedAction(id)) }}>Delete {name}</Button>
      <Note m={msg} />
    </div>
  )
}

export function FeedItemControls({ id, title }: { id: string; title: string }) {
  const { msg, pending, run } = useRun()
  return (
    <div className="flex flex-wrap gap-2 items-center">
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setFeedItemStatusAction(id, 'USED'))}>Mark &ldquo;{title.slice(0, 30)}&rdquo; as done</Button>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setFeedItemStatusAction(id, 'DISMISSED'))}>Dismiss</Button>
      <Note m={msg} />
    </div>
  )
}
