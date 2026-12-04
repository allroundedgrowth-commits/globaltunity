import Link from 'next/link'
import { notFound } from 'next/navigation'
import { applicantSubmission } from '@/lib/services/campaigns'
import { WithdrawCampaignApplication } from '@/components/campaigns/CampaignForms'
import { AppError } from '@/lib/errors'
import { Badge } from '@/components/ui/Badge'
import { pageSession } from '@/lib/auth/guards'

export const metadata = { title: 'Campaign application' }
export const dynamic = 'force-dynamic'

export default async function CampaignApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  await pageSession()
  let s
  try { s = await applicantSubmission(id) } catch (e) { if (e instanceof AppError && e.code === 'NOT_FOUND') notFound(); throw e }
  return <div className="container-page max-w-2xl py-8"><Link href={`/opportunities/${s.campaign.opportunity.slug}`} className="text-sm text-surface-500 hover:text-brand-600">Back to opportunity</Link><section className="card mt-4 p-6"><div className="flex items-center justify-between gap-3"><h1 className="text-xl font-bold text-surface-900">{s.campaign.title}</h1><Badge variant={s.status === 'SHORTLISTED' ? 'success' : s.status === 'DECLINED' ? 'danger' : 'neutral'}>{s.status}</Badge></div><p className="mt-1 text-sm text-surface-600">{s.campaign.organization.name} · {s.campaign.opportunity.title}</p><p className="mt-4 text-sm text-surface-700">Submitted {s.submittedAt.toISOString().slice(0, 10)}. Eligibility screening is advisory; the provider makes the decision.</p><details className="mt-4 text-sm"><summary className="cursor-pointer font-medium text-brand-700">Eligibility summary: {s.screeningVerdict}</summary><ul className="mt-2 space-y-1">{s.screening.map((x) => <li key={x.id}><strong>{x.verdict}:</strong> {x.message}</li>)}</ul></details>{s.decisionNote && <p className="mt-4 rounded-lg bg-surface-50 p-3 text-sm"><strong>Provider note:</strong> {s.decisionNote}</p>}{!['WITHDRAWN', 'PURGED'].includes(s.status) && <div className="mt-6"><WithdrawCampaignApplication submissionId={id} /></div>}</section></div>
}
