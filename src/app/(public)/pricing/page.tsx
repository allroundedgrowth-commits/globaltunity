import Link from 'next/link'
import { PlanCards } from '@/components/billing/PlanCards'
import { buttonClass } from '@/components/ui/button-styles'
import { formatPlanPrice, proPlan } from '@/lib/services/billing'

export const metadata = { title: 'Pricing', description: 'Globetunity is free. Pro adds more storage, tracking and assistant questions.' }
export const dynamic = 'force-dynamic'

export default async function PricingPage() {
  const plan = await proPlan()
  return (
    <div className="container-page py-12 max-w-4xl">
      <h1 className="text-3xl font-bold text-surface-900 mb-2">Pricing</h1>
      <p className="text-surface-600 mb-8">Discovering, checking and submitting opportunities is free. Pro is optional productivity support for applicants who want more storage, tracking and assistant capacity.</p>
      <PlanCards price={plan ? formatPlanPrice(plan) : null}
        action={plan ? <Link href="/account/billing" className={buttonClass()}>Get Pro</Link> : <p className="text-sm text-surface-600">Pro is not available to buy yet.</p>} />
      <p className="text-xs text-surface-500 mt-6">Payments are handled by Paystack. Pro renews automatically; cancel any time and it stays on until the end of the period you paid for.</p>
    </div>
  )
}
