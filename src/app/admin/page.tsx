import Link from 'next/link'
import { ExternalLink } from 'lucide-react'
import { qualityOverview } from '@/lib/services/admin'
import { curationQueues, demandAndCoverage, recentWork, RECHECK_DAYS, type Queue } from '@/lib/services/curation'
import { RunExpiryButton } from '@/components/admin/AdminButtons'
import { CheckLinksButton, StillCorrect } from '@/components/admin/CurationControls'
import { VerificationBadge } from '@/components/opportunities/badges'
import { buttonClass } from '@/components/ui/button-styles'
import { VERIFICATION_LABELS, type VerificationStatus } from '@/types'

export const metadata = { title: 'Admin · Curation desk' }
export const dynamic = 'force-dynamic'

const ACTION_LABELS: Record<string, string> = {
  VERIFY: 'Verified', RECHECK: 'Re-checked', CREATE: 'Added', UPDATE: 'Edited', ARCHIVE: 'Archived', DELETE: 'Deleted', EXPIRE: 'Expired',
  IMPORT_CREATE: 'Imported', IMPORT_UPDATE: 'Updated by import', SUBMISSION_APPROVED: 'Published from submission',
}

function QueueCard({ id, title, help, queue, recheck = false }: { id: string; title: string; help: string; queue: Queue; recheck?: boolean }) {
  return (
    <section className="card p-5" aria-labelledby={id}>
      <div className="flex items-baseline justify-between gap-3 mb-1">
        <h2 id={id} className="font-semibold text-surface-900">{title}</h2>
        <span className={`text-sm font-semibold ${queue.count ? 'text-warning-600' : 'text-success-700'}`}>{queue.count}</span>
      </div>
      <p className="text-xs text-surface-500 mb-3">{help}</p>
      {queue.count === 0 ? <p className="text-sm text-success-700">Nothing to do.</p> : (
        <ul className="divide-y divide-surface-100">
          {queue.items.map((i) => (
            <li key={i.id} className="py-2.5 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/admin/opportunities/${i.id}`} className="font-medium text-sm text-brand-700 hover:underline">{i.title}</Link>
                <VerificationBadge status={i.verificationStatus as VerificationStatus} />
              </div>
              <p className="text-xs text-surface-600">{i.providerName} · {i.reason}</p>
              <div className="flex flex-wrap items-center gap-3">
                <a href={i.checkUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-brand-600 hover:underline">
                  Open official page <ExternalLink size={11} aria-hidden /><span className="sr-only"> for {i.title} (opens in a new tab)</span>
                </a>
                <Link href={`/admin/opportunities/${i.id}`} className="text-xs text-brand-600 hover:underline">Edit or verify<span className="sr-only"> {i.title}</span></Link>
                {recheck && <StillCorrect id={i.id} title={i.title} />}
              </div>
            </li>
          ))}
        </ul>
      )}
      {queue.count > queue.items.length && <p className="text-xs text-surface-500 mt-2">Showing {queue.items.length} of {queue.count}, highest priority first.</p>}
    </section>
  )
}

export default async function CurationDesk() {
  const [q, quality, demand, work] = await Promise.all([curationQueues(), qualityOverview(), demandAndCoverage(), recentWork()])
  const inbox: [string, number, string][] = [
    ['Open reports from users', q.inbox.openReports, '/admin/reports'],
    ['Submitted listings to review', q.inbox.openSubmissions, '/admin/submissions'],
    ['New feed items', q.inbox.newFeedItems, '/admin/feeds'],
  ]
  const tile = (label: string, value: number, href: string, warn = false) => (
    <Link key={label} href={href} className="card p-4 hover:border-brand-200">
      <p className="text-sm text-surface-500">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${warn && value > 0 ? 'text-warning-600' : 'text-surface-900'}`}>{value}</p>
    </Link>
  )

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-surface-900 mb-1">Curation desk</h1>
          <p className="text-sm text-surface-500">What to check next, most important first. {quality.total} listings; all figures are live.</p>
        </div>
        <Link href="/admin/opportunities/new" className={buttonClass()}>Add a listing</Link>
      </div>

      <div className="grid sm:grid-cols-3 gap-3 mb-6">{inbox.map(([l, v, h]) => tile(l, v, h, true))}</div>

      <div className="grid lg:grid-cols-2 gap-5 mb-8">
        <QueueCard id="q-first" title="Needs first check" queue={q.firstCheck}
          help="Not verified yet. Ordered by how many people saved, track or viewed it, then by closing date. Open the editor to check every field and verify." />
        <QueueCard id="q-recheck" title="Re-check due" queue={q.recheck} recheck
          help={`Official page not read for over ${RECHECK_DAYS} days. If nothing changed, tick the box and press Still correct; otherwise edit the listing.`} />
        <QueueCard id="q-opened" title="Round may have opened" queue={q.opened}
          help="Marked closed, but the opening date has passed or is within 14 days. Check the page and set the round to open with its new dates." />
        <QueueCard id="q-closing" title="Closing in 14 days" queue={q.closingSoon} recheck
          help="People act on these now. Make sure the deadline and link are right." />
        <QueueCard id="q-links" title="Broken links" queue={q.brokenLinks}
          help="The application or official page returned 'not found' or the site no longer exists. Find the new address or archive the listing." />
        <section className="card p-5" aria-labelledby="links-check">
          <h2 id="links-check" className="font-semibold text-surface-900 mb-1">Link checks</h2>
          <p className="text-sm text-surface-600 mb-3">
            The daily job checks the 60 listings checked longest ago. {q.notLinkChecked} active listings have never been checked.
            Sites that block automated checks are marked &ldquo;could not confirm&rdquo;, not broken.
          </p>
          <CheckLinksButton />
        </section>
      </div>

      <h2 className="text-lg font-semibold text-surface-900 mb-3">What people want</h2>
      <div className="grid lg:grid-cols-3 gap-5 mb-8">
        <section className="card p-5" aria-labelledby="misses">
          <h3 id="misses" className="font-semibold text-surface-900 mb-1">Searches with no results</h3>
          <p className="text-xs text-surface-500 mb-3">Last 30 days. Candidates for new listings. No user details are stored.</p>
          {demand.misses.length === 0 ? <p className="text-sm text-surface-600">None yet.</p> : (
            <table className="w-full text-sm"><thead><tr className="text-left text-xs text-surface-500"><th className="py-1">Search</th><th className="py-1 text-right">Times</th></tr></thead>
              <tbody>{demand.misses.map((m) => <tr key={m.query} className="border-t border-surface-100"><td className="py-1.5">{m.query}</td><td className="py-1.5 text-right">{m.count}</td></tr>)}</tbody></table>
          )}
        </section>
        <section className="card p-5" aria-labelledby="demand">
          <h3 id="demand" className="font-semibold text-surface-900 mb-1">Most wanted listings</h3>
          <p className="text-xs text-surface-500 mb-3">By people tracking, saving and viewing. Keep these verified first.</p>
          {demand.topDemand.length === 0 ? <p className="text-sm text-surface-600">No user activity yet.</p> : (
            <ul className="space-y-2 text-sm">{demand.topDemand.map((d) => (
              <li key={d.id}>
                <Link href={`/admin/opportunities/${d.id}`} className="text-brand-700 hover:underline">{d.title}</Link>
                <span className="block text-xs text-surface-500">{d.tracking} tracking · {d.saved} saved · {d.viewed} viewed · {VERIFICATION_LABELS[d.verificationStatus as VerificationStatus] ?? d.verificationStatus}</span>
              </li>
            ))}</ul>
          )}
        </section>
        <section className="card p-5" aria-labelledby="coverage">
          <h3 id="coverage" className="font-semibold text-surface-900 mb-1">Coverage by category</h3>
          <p className="text-xs text-surface-500 mb-3">Active listings, and how many are verified. Empty categories are gaps to fill.</p>
          <table className="w-full text-sm"><thead><tr className="text-left text-xs text-surface-500"><th className="py-1">Category</th><th className="py-1 text-right">Active</th><th className="py-1 text-right">Verified</th></tr></thead>
            <tbody>{demand.coverage.map((c) => (
              <tr key={c.slug} className="border-t border-surface-100">
                <td className="py-1.5">{c.name}</td>
                <td className={`py-1.5 text-right ${c.active === 0 ? 'text-warning-600 font-semibold' : ''}`}>{c.active}</td>
                <td className="py-1.5 text-right">{c.verified}</td>
              </tr>
            ))}</tbody></table>
        </section>
      </div>

      <h2 className="text-lg font-semibold text-surface-900 mb-3">Recent work</h2>
      <div className="grid lg:grid-cols-3 gap-5 mb-8">
        <section className="card p-5" aria-labelledby="week">
          <h3 id="week" className="font-semibold text-surface-900 mb-3">Last 7 days</h3>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {([['Verified', work.week.verified], ['Re-checked', work.week.rechecked], ['Added', work.week.added], ['Edited', work.week.edited]] as const).map(([k, v]) => (
              <div key={k}><dt className="text-surface-500">{k}</dt><dd className="text-xl font-bold text-surface-900">{v}</dd></div>
            ))}
          </dl>
        </section>
        <section className="card p-5 lg:col-span-2" aria-labelledby="latest">
          <h3 id="latest" className="font-semibold text-surface-900 mb-3">Latest changes to listings</h3>
          {work.latest.length === 0 ? <p className="text-sm text-surface-600">Nothing yet.</p> : (
            <ul className="divide-y divide-surface-100 text-sm">{work.latest.map((l) => (
              <li key={l.id} className="py-1.5 flex flex-wrap gap-x-2">
                <span className="font-medium text-surface-800">{ACTION_LABELS[l.action] ?? l.action}</span>
                <Link href={`/admin/opportunities/${l.entityId}`} className="text-brand-700 hover:underline">{l.title}</Link>
                <span className="text-xs text-surface-500">{l.at.toISOString().slice(0, 16).replace('T', ' ')} UTC · {l.by}</span>
              </li>
            ))}</ul>
          )}
        </section>
      </div>

      <h2 className="text-lg font-semibold text-surface-900 mb-3">Data quality</h2>
      <div className="grid sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-4">
        {(['VERIFIED', 'PENDING', 'UNVERIFIED', 'EXPIRED', 'ARCHIVED'] as VerificationStatus[]).map((s) =>
          tile(VERIFICATION_LABELS[s], quality.byVerification[s] ?? 0, `/admin/opportunities?verification=${s}`, s === 'PENDING' || s === 'UNVERIFIED'))}
      </div>
      <div className="grid sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
        {tile('No source page', quality.missingSource, '/admin/opportunities?status=ACTIVE', true)}
        {tile('No deadline and round not set', quality.missingDeadline, '/admin/opportunities?status=ACTIVE', true)}
        {tile(`Verified over ${quality.staleDays} days ago`, quality.staleVerified, '/admin/opportunities?verification=VERIFIED', true)}
        {tile('Past deadline, still active', quality.pastDue, '/admin/opportunities?status=ACTIVE', true)}
      </div>
      <div className="card p-5">
        <h2 className="font-semibold text-surface-900 mb-1">Expire past deadlines</h2>
        <p className="text-sm text-surface-600 mb-3">Public pages already hide listings past their deadline. This updates their stored status and writes an audit entry. The daily job does this too.</p>
        <RunExpiryButton />
      </div>
    </>
  )
}
