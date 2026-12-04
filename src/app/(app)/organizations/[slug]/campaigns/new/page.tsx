import Link from 'next/link'
import { campaignSetupData, formatCampaignFee } from '@/lib/services/campaigns'
import { CampaignSetupForm } from '@/components/campaigns/CampaignForms'
import { pageSession } from '@/lib/auth/guards'

export const metadata = { title: 'Create application campaign' }
export const dynamic = 'force-dynamic'

export default async function NewCampaignPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  await pageSession()
  const { organization, fee } = await campaignSetupData(slug)
  return <div className="container-page max-w-3xl py-8">
    <Link href={`/organizations/${slug}/manage`} className="text-sm text-surface-500 hover:text-brand-600">Back to {organization.name}</Link>
    <h1 className="mt-1 text-2xl font-bold text-surface-900">Run an application campaign</h1>
    <p className="mt-2 text-sm text-surface-600">Publishing and listing opportunities remains free. The one-time campaign fee pays for consented application intake, eligibility summaries, decisions and CSV export. It never buys ranking or verification.</p>
    {!organization.verifiedAt && <p role="alert" className="mt-4 rounded-lg border border-warning-100 bg-warning-50 p-3 text-sm">An administrator must verify the organisation first.</p>}
    {organization.verifiedAt && organization.opportunities.length === 0 && <p role="alert" className="mt-4 rounded-lg border border-warning-100 bg-warning-50 p-3 text-sm">This organisation needs an active, verified listing before it can run a campaign.</p>}
    <section className="card mt-6 p-6">
      <div className="mb-5 rounded-lg bg-brand-50 p-4 text-sm text-surface-700"><strong>Price:</strong> {fee ? `${formatCampaignFee(fee)} once per campaign` : 'Campaign payment is not configured yet.'} Applicants never pay.</div>
      <CampaignSetupForm organizationSlug={slug} opportunities={organization.opportunities.map((o) => ({ id: o.id, title: o.title }))} />
    </section>
  </div>
}
