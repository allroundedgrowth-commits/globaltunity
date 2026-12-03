import { Check } from 'lucide-react'
import { planFeatures } from '@/lib/entitlements'

export function PlanCards({ price, action }: { price: string | null; action?: React.ReactNode }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <section className="card p-6" aria-labelledby="plan-free">
        <h2 id="plan-free" className="text-lg font-semibold text-surface-900">Free</h2>
        <p className="text-2xl font-bold text-surface-900 mt-1">$0</p>
        <ul className="mt-4 space-y-2 text-sm text-surface-700">
          {planFeatures('FREE').map((f) => <li key={f} className="flex gap-2"><Check size={16} className="text-success-600 shrink-0 mt-0.5" aria-hidden />{f}</li>)}
          <li className="flex gap-2"><Check size={16} className="text-success-600 shrink-0 mt-0.5" aria-hidden />Every listing, eligibility check and match score</li>
        </ul>
      </section>
      <section className="card p-6 border-brand-200" aria-labelledby="plan-pro">
        <h2 id="plan-pro" className="text-lg font-semibold text-surface-900">Pro</h2>
        <p className="text-2xl font-bold text-surface-900 mt-1">{price ?? 'Coming soon'}</p>
        <ul className="mt-4 space-y-2 text-sm text-surface-700">
          {planFeatures('PRO').map((f) => <li key={f} className="flex gap-2"><Check size={16} className="text-success-600 shrink-0 mt-0.5" aria-hidden />{f}</li>)}
        </ul>
        {action && <div className="mt-5">{action}</div>}
      </section>
    </div>
  )
}
