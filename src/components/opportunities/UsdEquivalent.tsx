import { formatMoney } from '@/lib/money'
import { usdEquivalent } from '@/lib/money-ecb'

/** "(about $1,069)" after a non-dollar amount. Renders nothing for USD or when no rate is available. */
export async function UsdEquivalent({ amount, currency, showSource = false }: { amount: number; currency: string | null; showSource?: boolean }) {
  const usd = await usdEquivalent(amount, currency)
  if (!usd) return null
  const text = `about ${formatMoney(Math.round(usd.amount), 'USD', 'en-US')}`
  return (
    <span title={`Converted at the European Central Bank reference rate of ${usd.rateDate}`}>
      {` (${text}`}
      {showSource && `, ECB rate of ${usd.rateDate}`}
      {')'}
    </span>
  )
}
