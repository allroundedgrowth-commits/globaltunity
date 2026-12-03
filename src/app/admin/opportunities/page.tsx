import Link from 'next/link'
import { listOpportunitiesForAdmin } from '@/lib/services/admin'
import { buttonClass } from '@/components/ui/button-styles'
import { VERIFICATION_LABELS } from '@/types'
import { BulkOpportunityTable } from '@/components/admin/BulkOpportunityTable'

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
      <BulkOpportunityTable rows={rows.map((o) => ({ id: o.id, title: o.title, providerName: o.providerName, status: o.status, verificationStatus: o.verificationStatus, closingDate: o.closingDate?.toISOString() ?? null, openReports: o.openReports, freshness: o.freshness }))} />
    </>
  )
}
