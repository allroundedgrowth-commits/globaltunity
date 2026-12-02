import Link from 'next/link'
import { listOpportunitiesForAdmin } from '@/lib/services/admin'
import { VerificationBadge } from '@/components/opportunities/badges'
import { buttonClass } from '@/components/ui/button-styles'
import { VERIFICATION_LABELS } from '@/types'

export const metadata = { title: 'Admin · Opportunities' }

export default async function AdminOpportunities({ searchParams }: { searchParams: Promise<{ q?: string; verification?: string; status?: string }> }) {
  const sp = await searchParams
  const pick = (v: string | undefined, allowed: string[]) => (v && allowed.includes(v) ? v : undefined)
  const filter = {
    q: sp.q?.slice(0, 100) || undefined,
    verification: pick(sp.verification, ['VERIFIED', 'PENDING', 'UNVERIFIED', 'EXPIRED', 'ARCHIVED']),
    status: pick(sp.status, ['ACTIVE', 'EXPIRED', 'ARCHIVED', 'DRAFT']),
  }
  const rows = await listOpportunitiesForAdmin(filter)

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 className="text-2xl font-bold text-surface-900">Opportunities ({rows.length})</h1>
        <Link href="/admin/opportunities/new" className={buttonClass()}>Add opportunity</Link>
      </div>
      <form className="flex flex-wrap gap-2 mb-4">
        <label htmlFor="q" className="sr-only">Search</label>
        <input id="q" name="q" defaultValue={filter.q} placeholder="Title or provider" className="input w-64" />
        <label htmlFor="verification" className="sr-only">Checking status</label>
        <select id="verification" name="verification" defaultValue={filter.verification ?? ''} className="input w-56">
          <option value="">Any checking status</option>
          {Object.entries(VERIFICATION_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <label htmlFor="status" className="sr-only">Status</label>
        <select id="status" name="status" defaultValue={filter.status ?? ''} className="input w-40">
          <option value="">Any status</option>
          {['ACTIVE', 'EXPIRED', 'ARCHIVED', 'DRAFT'].map((s) => <option key={s}>{s}</option>)}
        </select>
        <button className={buttonClass({ variant: 'secondary' })}>Filter</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-surface-50 text-left text-surface-500">
            <tr><th className="p-3">Title</th><th className="p-3">Status</th><th className="p-3">Checking</th><th className="p-3">Closes</th><th className="p-3">Open reports</th></tr>
          </thead>
          <tbody className="divide-y divide-surface-100">
            {rows.map((o) => (
              <tr key={o.id}>
                <td className="p-3"><Link href={`/admin/opportunities/${o.id}`} className="text-brand-700 hover:underline">{o.title}</Link><div className="text-xs text-surface-500">{o.providerName}</div></td>
                <td className="p-3">{o.status}</td>
                <td className="p-3"><VerificationBadge status={o.verificationStatus} /></td>
                <td className="p-3 whitespace-nowrap">{o.closingDate ? o.closingDate.toISOString().slice(0, 10) : '—'}</td>
                <td className="p-3">{o.openReports || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
