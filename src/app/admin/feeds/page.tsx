import Link from 'next/link'
import { feedQueue, listFeeds } from '@/lib/services/feeds'
import { listCategories } from '@/lib/services/admin'
import { AddFeedForm, FeedItemControls, FeedRowControls } from '@/components/admin/FeedControls'
import { buttonClass } from '@/components/ui/button-styles'

export const metadata = { title: 'Admin · Feeds' }
export const dynamic = 'force-dynamic'

export default async function AdminFeeds() {
  const [feeds, queue, cats] = await Promise.all([listFeeds(), feedQueue(), listCategories()])
  return (
    <>
      <h1 className="text-2xl font-bold text-surface-900 mb-1">Feeds</h1>
      <p className="text-sm text-surface-500 mb-6">
        Feeds are checked daily. New items wait here; nothing is published until you create a listing from an item and check it against the official page.
      </p>

      <section className="card p-5 mb-6" aria-labelledby="queue">
        <h2 id="queue" className="font-semibold text-surface-900 mb-3">New items ({queue.length})</h2>
        {queue.length === 0 ? <p className="text-sm text-surface-600">Nothing new.</p> : (
          <ul className="divide-y divide-surface-100">
            {queue.map((i) => (
              <li key={i.id} className="py-3 space-y-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <a href={i.link} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-brand-700 hover:underline">{i.title}</a>
                  <span className="text-xs text-surface-500">{i.source.name}{i.publishedAt ? ` · ${i.publishedAt.toISOString().slice(0, 10)}` : ''}</span>
                </div>
                {i.summary && <p className="text-sm text-surface-600 line-clamp-2">{i.summary}</p>}
                <div className="flex flex-wrap gap-2 items-center">
                  <Link href={`/admin/opportunities/new?feedItem=${i.id}`} className={buttonClass({ size: 'sm' })}>Create listing from this</Link>
                  <FeedItemControls id={i.id} title={i.title} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-5 mb-6" aria-labelledby="sources">
        <h2 id="sources" className="font-semibold text-surface-900 mb-3">Sources</h2>
        {feeds.length === 0 ? <p className="text-sm text-surface-600">No feeds yet.</p> : (
          <ul className="divide-y divide-surface-100">
            {feeds.map((f) => (
              <li key={f.id} className="py-3 space-y-1 text-sm">
                <p className="font-medium text-surface-900">{f.name} {!f.enabled && <span className="text-xs text-surface-500">(paused)</span>}</p>
                <p className="text-xs text-surface-500 break-all">{f.url}</p>
                <p className="text-xs text-surface-600">Reuse: {f.permission}</p>
                <p className="text-xs text-surface-600">
                  {f.lastFetchedAt ? `Last fetched ${f.lastFetchedAt.toISOString().replace('T', ' ').slice(0, 16)} UTC` : 'Not fetched yet'} · {f._count.items} new
                  {f.lastError && <span className="text-danger-600"> · Last error: {f.lastError}</span>}
                </p>
                <FeedRowControls id={f.id} name={f.name} enabled={f.enabled} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-5" aria-labelledby="add-feed">
        <h2 id="add-feed" className="font-semibold text-surface-900 mb-3">Add a feed</h2>
        <AddFeedForm categories={cats.map((c) => ({ slug: c.slug, name: c.name }))} />
      </section>
    </>
  )
}
