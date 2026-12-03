import Link from 'next/link'
import { pageSession } from '@/lib/auth/guards'
import { AppError } from '@/lib/errors'
import { completeCheckout, isProActive } from '@/lib/services/billing'
import { buttonClass } from '@/components/ui/button-styles'

export const metadata = { title: 'Payment' }
export const dynamic = 'force-dynamic'

// Paystack sends the user here with ?reference=...; the payment is verified with Paystack's API.
export default async function BillingCallback({ searchParams }: { searchParams: Promise<{ reference?: string; trxref?: string }> }) {
  const p = await searchParams
  const session = await pageSession()
  let message: string
  let ok = false
  try {
    const s = await completeCheckout(String(p.reference ?? p.trxref ?? ''), session.user.id)
    ok = isProActive(s)
    message = ok ? 'Payment confirmed. You now have Pro.' : 'We could not confirm the payment yet. If you were charged, Pro will switch on within a few minutes.'
  } catch (e) {
    if (!(e instanceof AppError)) throw e
    message = e.message
  }
  return (
    <div className="container-page py-12 max-w-xl">
      <h1 className="text-2xl font-bold text-surface-900 mb-3">{ok ? 'Welcome to Pro' : 'Payment'}</h1>
      <p role={ok ? 'status' : 'alert'} className={`text-sm ${ok ? 'text-success-700' : 'text-surface-700'}`}>{message}</p>
      <Link href="/account/billing" className={buttonClass({ variant: 'secondary' }, 'mt-6')}>Plan and billing</Link>
    </div>
  )
}
