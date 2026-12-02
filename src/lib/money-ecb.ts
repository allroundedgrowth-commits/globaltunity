// European Central Bank daily reference rates (about 30 currencies, published each working day).
// Free, no key: https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/
// Used only to show an approximate US dollar figure next to the amount the official page states.

import { convert, type CurrencyRateProvider } from './money'
import { logger } from './logger'

export const ECB_DAILY_URL = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml'

export interface EcbRates {
  /** Publication date, YYYY-MM-DD. */
  date: string
  /** Units of each currency per 1 EUR. EUR itself is 1. */
  rates: Record<string, number>
}

/** Parses the ECB daily XML. Returns null if the date or any valid rate is missing. */
export function parseEcbXml(xml: string): EcbRates | null {
  const date = /<Cube\s+time=['"](\d{4}-\d{2}-\d{2})['"]/.exec(xml)?.[1]
  if (!date) return null
  const rates: Record<string, number> = { EUR: 1 }
  for (const m of xml.matchAll(/<Cube\s+currency=['"]([A-Z]{3})['"]\s+rate=['"]([0-9.]+)['"]/g)) {
    const r = Number(m[2])
    if (Number.isFinite(r) && r > 0) rates[m[1]] = r
  }
  return Object.keys(rates).length > 1 ? { date, rates } : null
}

/** Cross rate through EUR: units of `to` per one `from`, or null if either is not published. */
export function crossRate(r: EcbRates, from: string, to: string): number | null {
  const f = r.rates[from], t = r.rates[to]
  return f && t ? t / f : null
}

async function fetchEcbRates(): Promise<EcbRates | null> {
  try {
    const res = await fetch(ECB_DAILY_URL, { next: { revalidate: 12 * 60 * 60 }, signal: AbortSignal.timeout(5000) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const parsed = parseEcbXml(await res.text())
    if (!parsed) throw new Error('unrecognised ECB response')
    return parsed
  } catch (err) {
    // No rate means no dollar figure; the stated amount is still shown.
    logger.warn('ECB exchange rates unavailable', { err: String(err) })
    return null
  }
}

export class EcbRateProvider implements CurrencyRateProvider {
  constructor(private readonly load: () => Promise<EcbRates | null> = fetchEcbRates) {}
  async getRate(from: string, to: string) {
    const r = await this.load()
    return r ? crossRate(r, from, to) : null
  }
}

/** Approximate US dollar value and the ECB rate date, or null for USD amounts or when no rate is available. */
export async function usdEquivalent(amount: number, currency: string | null, load: () => Promise<EcbRates | null> = fetchEcbRates) {
  if (!currency || currency === 'USD') return null
  const rates = await load()
  if (!rates) return null
  const c = await convert(amount, currency, 'USD', new EcbRateProvider(async () => rates))
  return c.approximate ? { amount: c.amount, rateDate: rates.date } : null
}
