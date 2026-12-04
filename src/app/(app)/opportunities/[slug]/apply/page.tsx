import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getOpportunityBySlug } from '@/lib/db/opportunities'
import { activeCampaignForOpportunity, publicCampaign } from '@/lib/services/campaigns'
import { CampaignApplicationForm } from '@/components/campaigns/CampaignForms'
import { pageSession } from '@/lib/auth/guards'

export const metadata = { title: 'Apply through Globetunity' }
export const dynamic = 'force-dynamic'

export default async function CampaignApplyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  await pageSession()
  const opportunity = await getOpportunityBySlug(slug)
  if (!opportunity) notFound()
  const active = await activeCampaignForOpportunity(opportunity.id)
  if (!active) notFound()
  const campaign = await publicCampaign(active.id)
  return <div className="container-page max-w-3xl py-8"><Link href={`/opportunities/${slug}`} className="text-sm text-surface-500 hover:text-brand-600">Back to opportunity</Link><h1 className="mt-1 text-2xl font-bold text-surface-900">{campaign.title}</h1><p className="mt-1 text-sm text-surface-600">Application managed by {campaign.organization.name} through Globetunity · closes {campaign.closesAt.toISOString().slice(0, 10)}</p>
    {campaign.existing ? <section className="card mt-6 p-6"><h2 className="font-semibold text-surface-900">You already applied</h2><p className="my-2 text-sm text-surface-600">Status: {campaign.existing.status}</p><Link href={`/campaign-applications/${campaign.existing.id}`} className="text-sm text-brand-700 hover:underline">View my application</Link></section> : <><section className="card mt-6 p-5 text-sm text-surface-700"><h2 className="font-semibold text-surface-900">Before you apply</h2><p className="mt-2">{campaign.instructions || 'Answer the questions below. The provider will review your application.'}</p><ul className="mt-3 list-disc space-y-1 pl-5"><li>Your name, email, answers and an advisory eligibility summary go only to the verified organisation owner.</li><li>Globetunity does not sell your information or use payment to rank this listing.</li><li>Your answers are erased 180 days after applications close, or immediately if you withdraw.</li></ul></section><section className="card mt-5 p-6"><CampaignApplicationForm campaignId={campaign.id} questions={campaign.questions} /></section></>}
  </div>
}
