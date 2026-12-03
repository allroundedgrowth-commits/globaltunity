import prisma from '@/lib/db/client'
import { pageSession } from '@/lib/auth/guards'
import { PlanCards } from '@/components/billing/PlanCards'
import { Button } from '@/components/ui/Button'
import { manageSubscriptionAction, upgradeAction } from '@/lib/billing/actions'
import { billingEnabled, formatPlanPrice, isProActive, proPlan } from '@/lib/services/billing'

export const metadata = { title: 'Plan and billing' }
export const dynamic = 'force-dynamic'

const STATUS: Record<string, string> = {
  active: 'Active. Renews automatically.',
  'non-renewing': 'Cancelled. Pro stays on until the end of the period you paid for.',
  attention: 'Your last payment failed. Paystack will try again; update your card to keep Pro.',
  cancelled: 'Cancelled.',
  complete: 'Ended.',
  pending: 'Being set up.',
}

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  const { error } = await searchParams
  const session = await pageSession()
  const [sub, plan] = await Promise.all([prisma.subscription.findUnique({ where: { userId: session.user.id } }), proPlan()])
  const pro = isProActive(sub)
  const end = sub?.currentPeriodEnd?.toISOString().slice(0, 10)

  return (
    <div className="container-page py-8 max-w-3xl">
      <h1 className="text-2xl font-bold text-surface-900 mb-1">Plan and billing</h1>
      <p className="text-sm text-surface-500 mb-6">You are on <strong>{pro ? 'Pro' : 'Free'}</strong>.</p>
      {error && <p role="alert" className="mb-4 text-sm text-danger-600 bg-danger-50 border border-danger-100 rounded-lg px-3 py-2">{error === 'rate' ? 'Too many attempts. Try again later.' : error}</p>}
      {sub && (
        <section className="card p-5 mb-6" aria-labelledby="sub-heading">
          <h2 id="sub-heading" className="font-semibold text-surface-900 mb-1">Your subscription</h2>
          <p className="text-sm text-surface-700">{STATUS[sub.status] ?? sub.status}{end && pro ? ` Current period ends ${end}.` : ''}</p>
          {sub.subscriptionCode && billingEnabled() && (
            <form action={manageSubscriptionAction} className="mt-3"><Button type="submit" variant="secondary" size="sm">Cancel or change card</Button></form>
          )}
        </section>
      )}
      <PlanCards price={plan ? formatPlanPrice(plan) : null}
        action={pro ? <p className="text-sm text-success-700">You have Pro.</p>
          : plan ? <form action={upgradeAction}><Button type="submit">Pay with Paystack</Button></form>
          : <p className="text-sm text-surface-600">Pro is not available to buy yet.</p>} />
      {plan && !pro && <p className="text-xs text-surface-500 mt-4">You will be sent to Paystack to pay by card. Recurring payments are by card only; Paystack does not support M-PESA for subscriptions.</p>}
    </div>
  )
}
