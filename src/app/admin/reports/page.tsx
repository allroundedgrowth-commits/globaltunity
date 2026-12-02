import Link from 'next/link'
import { listReports } from '@/lib/services/admin'
import { ReportResolver } from '@/components/admin/AdminButtons'

export const metadata = { title: 'Admin · Reports' }

const TYPES: Record<string, string> = { DEADLINE: 'Deadline', ELIGIBILITY: 'Eligibility', LINK: 'Broken or wrong link', FUNDING: 'Funding', OTHER: 'Other' }

export default async function Reports({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const st = (await searchParams).status
  const status = st === 'RESOLVED' || st === 'REJECTED' ? st : 'OPEN'
  const reports = await listReports(status)
  return (
    <>
      <h1 className="text-2xl font-bold text-surface-900 mb-4">Reported inaccuracies</h1>
      <nav className="flex gap-2 mb-4 text-sm" aria-label="Report status">
        {(['OPEN', 'RESOLVED', 'REJECTED'] as const).map((s) => (
          <Link key={s} href={`/admin/reports?status=${s}`} aria-current={s === status ? 'page' : undefined}
            className={`px-3 py-1 rounded-full border ${s === status ? 'bg-brand-600 text-white border-brand-600' : 'bg-white border-surface-200'}`}>{s.toLowerCase()}</Link>
        ))}
      </nav>
      {reports.length === 0 ? <p className="card p-5 text-sm text-surface-600">No {status.toLowerCase()} reports.</p> : (
        <ul className="space-y-3">
          {reports.map((r) => (
            <li key={r.id} className="card p-4">
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <Link href={`/admin/opportunities/${r.opportunity.id}`} className="font-medium text-brand-700 hover:underline">{r.opportunity.title}</Link>
                <span className="text-surface-500">{TYPES[r.type] ?? r.type} · {r.createdAt.toISOString().slice(0, 10)} · {r.user?.email ?? 'deleted user'}</span>
              </div>
              <p className="text-sm text-surface-800 mt-2 whitespace-pre-wrap">{r.message}</p>
              {r.resolution && <p className="text-xs text-surface-500 mt-2">Resolution: {r.resolution}</p>}
              {status === 'OPEN' && <ReportResolver id={r.id} />}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
