import Link from 'next/link'
import { listCategories, listOpportunitiesForAdmin, type AdminOpportunityFilter } from '@/lib/services/admin'
import { buttonClass } from '@/components/ui/button-styles'
import { VERIFICATION_LABELS } from '@/types'
import { BulkOpportunityTable } from '@/components/admin/BulkOpportunityTable'

export const metadata = { title: 'Admin · Opportunities' }

const STATUSES = ['ACTIVE', 'EXPIRED', 'ARCHIVED', 'DRAFT']
const ATTENTION = ['REPORTS', 'MISSING_SOURCE', 'BROKEN_LINK', 'CLOSING_SOON', 'STALE'] as const
const SORTS = ['UPDATED', 'CLOSING', 'STALE', 'TITLE'] as const

export default async function AdminOpportunities({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams
  const pick = <T extends string>(v: string | undefined, allowed: readonly T[]) => (v && allowed.includes(v as T) ? v as T : undefined)
  const filter: AdminOpportunityFilter = {
    q: sp.q?.trim().slice(0, 100) || undefined,
    verification: pick(sp.verification, Object.keys(VERIFICATION_LABELS)),
    status: pick(sp.status, STATUSES),
    category: sp.category?.slice(0, 60) || undefined,
    attention: pick(sp.attention, ATTENTION),
    sort: pick(sp.sort, SORTS),
  }
  const [rows, categories] = await Promise.all([listOpportunitiesForAdmin(filter), listCategories()])

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div><h1 className="text-2xl font-bold text-surface-900">Manage opportunities ({rows.length})</h1><p className="text-sm text-surface-500">Find, review, preview and update every listing.</p></div>
        <Link href="/admin/opportunities/new" className={buttonClass()}>Add opportunity</Link>
      </div>
      <form className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div><label htmlFor="q" className="label">Search</label><input id="q" name="q" defaultValue={filter.q} placeholder="Title, provider or category" className="input" /></div>
        <div><label htmlFor="verification" className="label">Checking status</label><select id="verification" name="verification" defaultValue={filter.verification ?? ''} className="input"><option value="">Any checking status</option>{Object.entries(VERIFICATION_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div><label htmlFor="status" className="label">Lifecycle</label><select id="status" name="status" defaultValue={filter.status ?? ''} className="input"><option value="">Any lifecycle</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></div>
        <div><label htmlFor="category" className="label">Category</label><select id="category" name="category" defaultValue={filter.category ?? ''} className="input"><option value="">Any category</option>{categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}</select></div>
        <div><label htmlFor="attention" className="label">Needs attention</label><select id="attention" name="attention" defaultValue={filter.attention ?? ''} className="input"><option value="">Anything</option><option value="REPORTS">Open reports</option><option value="MISSING_SOURCE">Missing source</option><option value="BROKEN_LINK">Broken link</option><option value="CLOSING_SOON">Closing in 14 days</option><option value="STALE">Source check overdue</option></select></div>
        <div><label htmlFor="sort" className="label">Sort by</label><select id="sort" name="sort" defaultValue={filter.sort ?? 'UPDATED'} className="input"><option value="UPDATED">Recently updated</option><option value="CLOSING">Closing soonest</option><option value="STALE">Oldest source check</option><option value="TITLE">Title</option></select></div>
        <div className="flex items-end gap-2 lg:col-span-2"><button className={buttonClass({ variant: 'secondary' })}>Apply filters</button><Link href="/admin/opportunities" className={buttonClass({ variant: 'ghost' })}>Clear</Link></div>
      </form>
      <BulkOpportunityTable rows={rows.map((o) => ({
        id: o.id, slug: o.slug, title: o.title, providerName: o.providerName, categoryName: o.category.name,
        status: o.status, verificationStatus: o.verificationStatus, closingDate: o.closingDate?.toISOString() ?? null,
        openReports: o.openReports, freshness: o.freshness, sourceUrl: o.sourceUrl ?? o.officialUrl, isFeatured: o.isFeatured,
      }))} />
    </>
  )
}
