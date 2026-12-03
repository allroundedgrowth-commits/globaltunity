import Link from 'next/link'
import { listSubmissions } from '@/lib/services/submissions'
import { SubmissionReview } from '@/components/admin/AdminButtons'

export const metadata = { title: 'Admin · Submissions' }

const show = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : Array.isArray(v) ? v.join(', ') : String(v))
const KEYS = ['providerName', 'category', 'applicationUrl', 'sourceUrl', 'eligibleCountries', 'closingDate', 'fundingType', 'shortDescription']

export default async function Submissions({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const st = (await searchParams).status
  const status = st === 'APPROVED' || st === 'REJECTED' ? st : 'OPEN'
  const rows = await listSubmissions(status)
  return (
    <>
      <h1 className="text-2xl font-bold text-surface-900 mb-1">Submitted opportunities</h1>
      <p className="text-sm text-surface-500 mb-4">Approving publishes the listing as “not verified”. It still needs checking against the official source.</p>
      <nav className="flex gap-2 mb-4 text-sm" aria-label="Submission status">
        {(['OPEN', 'APPROVED', 'REJECTED'] as const).map((s) => (
          <Link key={s} href={`/admin/submissions?status=${s}`} aria-current={s === status ? 'page' : undefined}
            className={`px-3 py-1 rounded-full border ${s === status ? 'bg-brand-600 text-white border-brand-600' : 'bg-white border-surface-200'}`}>{s.toLowerCase()}</Link>
        ))}
      </nav>
      {rows.length === 0 ? <p className="card p-5 text-sm text-surface-600">No {status.toLowerCase()} submissions.</p> : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="card p-4">
              <div className="flex flex-wrap justify-between gap-2">
                <h2 className="font-medium text-surface-900">{r.title}</h2>
                <span className="text-xs text-surface-500">{r.createdAt.toISOString().slice(0, 10)} · {r.user?.email ?? 'deleted user'}{r.submitterRole ? ` · ${r.submitterRole}` : ''}{r.organization ? ` · for ${r.organization.name} (${r.organization.verifiedAt ? 'verified' : 'not verified'})` : ''}</span>
              </div>
              <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-1 mt-3 text-xs">
                {KEYS.map((k) => <div key={k} className="flex gap-2"><dt className="text-surface-500 w-32 shrink-0">{k}</dt><dd className="text-surface-800 break-all">{show(r.payload[k])}</dd></div>)}
              </dl>
              {r.opportunityId && <Link href={`/admin/opportunities/${r.opportunityId}`} className="text-sm text-brand-700 hover:underline mt-2 inline-block">Open published listing</Link>}
              {r.reviewNote && <p className="text-xs text-surface-500 mt-2">Note: {r.reviewNote}</p>}
              {status === 'OPEN' && <SubmissionReview id={r.id} />}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
