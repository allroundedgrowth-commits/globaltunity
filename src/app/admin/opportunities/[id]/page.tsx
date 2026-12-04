import Link from 'next/link'
import { notFound } from 'next/navigation'
import { auditFor, getOpportunityForAdmin, listCategories } from '@/lib/services/admin'
import { opportunityToForm } from '@/lib/admin/form'
import { OpportunityForm } from '@/components/admin/OpportunityForm'
import { ArchiveDelete, VerifyPanel } from '@/components/admin/AdminButtons'
import { VerificationBadge } from '@/components/opportunities/badges'

export const metadata = { title: 'Admin · Edit opportunity' }

const CHECK_FIELDS = ['eligible countries and citizenships', 'exclusions', 'education', 'age', 'experience', 'funding', 'opening and closing dates', 'application link', 'round status']

export default async function EditOpportunity({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [o, cats, log] = await Promise.all([getOpportunityForAdmin(id), listCategories(), auditFor(id)])
  if (!o) notFound()

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2">
        <div className="flex flex-wrap items-center gap-2 mb-1">
          <h1 className="text-2xl font-bold text-surface-900">{o.title}</h1>
          <VerificationBadge status={o.verificationStatus} size="md" />
        </div>
        <p className="text-sm text-surface-500 mb-6">
          Status {o.status} · <Link href={`/admin/opportunities/${o.id}/preview`} className="text-brand-600 hover:underline">View as applicant</Link>
          {o.status === 'ACTIVE' && <> · <Link href={`/opportunities/${o.slug}`} className="text-brand-600 hover:underline">View public page</Link></>}
          {o.lastVerifiedAt && ` · Verified ${o.lastVerifiedAt.toISOString().slice(0, 10)}`}
        </p>
        <OpportunityForm id={o.id} initial={opportunityToForm(o)} categories={cats.map((c) => ({ slug: c.slug, name: c.name }))} />
      </div>
      <aside className="space-y-5">
        {o.status === 'ACTIVE' && <VerifyPanel id={o.id} sourceUrl={o.sourceUrl ?? o.officialUrl ?? ''} fields={CHECK_FIELDS} />}
        <ArchiveDelete id={o.id} status={o.status} />
        <div className="card p-5">
          <h2 className="font-semibold text-surface-900 mb-3">History</h2>
          {log.length ? (
            <ul className="space-y-2 text-xs text-surface-600">
              {log.map((l) => <li key={l.id}><span className="font-medium text-surface-800">{l.action}</span> · {l.createdAt.toISOString().slice(0, 16).replace('T', ' ')} UTC{l.actorId ? '' : ' · system'}</li>)}
            </ul>
          ) : <p className="text-sm text-surface-500">No changes recorded.</p>}
        </div>
      </aside>
    </div>
  )
}
