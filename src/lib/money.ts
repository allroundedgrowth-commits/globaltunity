// Currency conversion behind an interface (spec 01 R4.3). No rates are hardcoded: until a
// real provider is configured, amounts are shown only in the currency the source states.

export interface CurrencyRateProvider {
  /** Units of `to` per one unit of `from` at time `at`, or null when unknown. */
  getRate(from: string, to: string, at: Date): Promise<number | null>
}

export class NullRateProvider implements CurrencyRateProvider {
  async getRate() {
    return null
  }
}

export interface Converted {
  amount: number
  currency: string
  /** True when the value was converted and is therefore approximate. */
  approximate: boolean
}

export async function convert(amount: number, from: string, to: string | null, provider: CurrencyRateProvider = new NullRateProvider(), at = new Date()): Promise<Converted> {
  if (!to || to === from) return { amount, currency: from, approximate: false }
  const rate = await provider.getRate(from, to, at)
  return rate === null ? { amount, currency: from, approximate: false } : { amount: amount * rate, currency: to, approximate: true }
}

export function formatMoney(amount: number, currency: string, locale?: string) {
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount)
  } catch {
    return `${currency} ${amount.toLocaleString(locale)}`
  }
}
