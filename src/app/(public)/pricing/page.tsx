import Link from 'next/link'
import { PlanCards } from '@/components/billing/PlanCards'
import { buttonClass } from '@/components/ui/button-styles'
import { formatPlanPrice, proPlan } from '@/lib/services/billing'
import { campaignFee, formatCampaignFee } from '@/lib/services/campaigns'

export const metadata = { title: 'Pricing', description: 'Globetunity is free. Pro adds more storage, tracking and assistant questions.' }
export const dynamic = 'force-dynamic'

export default async function PricingPage() {
  const [plan, fee] = await Promise.all([proPlan(), Promise.resolve(campaignFee())])
  return (
    <div className="container-page py-12 max-w-4xl">
      <h1 className="text-3xl font-bold text-surface-900 mb-2">Pricing</h1>
      <p className="text-surface-600 mb-8">Discovering, checking and submitting opportunities is free. Pro is optional productivity support for applicants who want more storage, tracking and assistant capacity.</p>
      <PlanCards price={plan ? formatPlanPrice(plan) : null}
        action={plan ? <Link href="/account/billing" className={buttonClass()}>Get Pro</Link> : <p className="text-sm text-surface-600">Pro is not available to buy yet.</p>} />
      <section className="card mt-6 border-brand-200 p-6" aria-labelledby="provider-pricing">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">For funders and opportunity providers</p>
        <h2 id="provider-pricing" className="mt-1 text-xl font-semibold text-surface-900">Run applications through Globetunity</h2>
        <p className="mt-2 text-sm text-surface-600">Publishing a listing remains free. A one-time campaign fee adds consented application intake, custom questions, eligibility summaries, shortlist decisions and CSV export. Paying never affects ranking or verification.</p>
        <p className="mt-3 text-lg font-bold text-surface-900">{fee ? `${formatCampaignFee(fee)} per campaign` : 'Contact us to run a campaign'}</p>
        <Link href="/organizations" className={buttonClass({ variant: 'secondary' }, 'mt-4')}>Manage a provider organisation</Link>
      </section>
      <p className="text-xs text-surface-500 mt-6">Payments are handled by Paystack. Pro renews automatically; cancel any time and it stays on until the end of the period you paid for.</p>
    </div>
  )
}
