import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getOwnerCampaign, formatCampaignFee } from '@/lib/services/campaigns'
import { campaignCheckoutAction } from '@/lib/campaigns/actions'
import { CampaignDecision } from '@/components/campaigns/CampaignForms'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { AppError } from '@/lib/errors'
import { pageSession } from '@/lib/auth/guards'

export const metadata = { title: 'Manage application campaign' }
export const dynamic = 'force-dynamic'

const SCREEN: Record<string, string> = { ELIGIBLE: 'Eligibility checks passed', ELIGIBILITY_UNKNOWN: 'Needs confirmation', NOT_ELIGIBLE: 'A stated criterion may not be met' }
export default async function CampaignPage({ params, searchParams }: { params: Promise<{ slug: string; id: string }>; searchParams: Promise<{ error?: string; paid?: string }> }) {
  const { slug, id } = await params
  await pageSession()
  const sp = await searchParams
  let campaign
  try { campaign = await getOwnerCampaign(id) } catch (e) { if (e instanceof AppError && e.code === 'NOT_FOUND') notFound(); throw e }
  if (campaign.organization.slug !== slug) notFound()
  const paid = !!campaign.paidAt
  return <div className="container-page py-8 space-y-6">
    <div><Link href={`/organizations/${slug}/manage`} className="text-sm text-surface-500 hover:text-brand-600">Back to {campaign.organization.name}</Link><div className="mt-1 flex flex-wrap items-center gap-2"><h1 className="text-2xl font-bold text-surface-900">{campaign.title}</h1><Badge variant={paid ? 'success' : 'warning'}>{campaign.effectiveStatus}</Badge></div><p className="mt-1 text-sm text-surface-600">For <Link href={`/opportunities/${campaign.opportunity.slug}`} className="text-brand-700 hover:underline">{campaign.opportunity.title}</Link> · closes {campaign.closesAt.toISOString().slice(0, 10)}</p></div>
    {sp.paid && <p role="status" className="rounded-lg border border-success-100 bg-success-50 p-3 text-sm text-success-700">Payment verified. The campaign is active.</p>}
    {sp.error && <p role="alert" className="rounded-lg border border-danger-100 bg-danger-50 p-3 text-sm text-danger-700">{sp.error}</p>}
    {!paid && campaign.effectiveStatus === 'CLOSED' && <p role="note" className="rounded-lg border border-surface-200 bg-surface-50 p-3 text-sm text-surface-700">This unpaid campaign expired. Create a new round from the organisation page.</p>}
    {!paid && campaign.effectiveStatus !== 'CLOSED' && <section className="card p-6"><h2 className="font-semibold text-surface-900">Activate application intake</h2><p className="my-2 text-sm text-surface-600">{campaign.fee ? `${formatCampaignFee(campaign.fee)} one time.` : 'Campaign payments are not configured.'} Paying activates the form, eligibility summaries, owner decisions and CSV export. It does not promote the listing.</p>{campaign.fee && <form action={campaignCheckoutAction.bind(null, slug, id)}><Button type="submit">Pay with Paystack and activate</Button></form>}</section>}
    <section className="card p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-surface-900">Applications ({campaign.submissions.length})</h2><p className="text-xs text-surface-500">Only the organisation owner can see this table. Applicant answers are erased 180 days after closing.</p></div>{paid && <a href={`/api/organizations/campaigns/${id}/export`} className="text-sm font-medium text-brand-700 hover:underline">Export CSV</a>}</div>
      {campaign.submissions.length === 0 ? <p className="mt-4 text-sm text-surface-600">No applications yet.</p> : <div className="mt-4 space-y-4">{campaign.submissions.map((s) => <article key={s.id} className="rounded-lg border border-surface-200 p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-medium text-surface-900">{s.applicant?.name ?? (s.status === 'WITHDRAWN' ? 'Withdrawn applicant' : 'Applicant data purged')}</h3><p className="text-xs text-surface-500">{s.applicant ? `${s.applicant.email} · ` : ''}submitted {s.submittedAt.toISOString().slice(0, 10)}</p></div><div className="text-right">{s.screeningVerdict && <Badge variant={s.screeningVerdict === 'ELIGIBLE' ? 'success' : s.screeningVerdict === 'NOT_ELIGIBLE' ? 'danger' : 'warning'}>{SCREEN[s.screeningVerdict] ?? s.screeningVerdict}</Badge>}<p className="mt-1 text-xs text-surface-500">{s.status}</p></div></div>
        {s.answers && <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">{campaign.questions.map((q) => <div key={q.id}><dt className="text-xs text-surface-500">{q.label}</dt><dd className="whitespace-pre-wrap text-surface-800">{String(s.answers?.[q.id] ?? '—')}</dd></div>)}</dl>}
        <details className="my-3 text-xs"><summary className="cursor-pointer text-brand-700">Eligibility explanation</summary><ul className="mt-2 space-y-1">{s.screening.map((x) => <li key={x.id}><strong>{x.verdict}:</strong> {x.message}</li>)}</ul></details>
        {!['WITHDRAWN', 'PURGED'].includes(s.status) && <CampaignDecision campaignId={id} submissionId={s.id} current={s.status} />}
      </article>)}</div>}
    </section>
  </div>
}
