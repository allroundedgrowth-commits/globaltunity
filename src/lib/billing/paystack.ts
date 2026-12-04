// Minimal Paystack REST client (https://paystack.com/docs/api/). Only what Pro billing needs.
// Responses are reduced to the fields the app uses; error bodies are never logged.

import { createHmac, timingSafeEqual } from 'node:crypto'

type Fetch = typeof fetch

export interface PaystackPlan {
  plan_code: string
  name: string
  amount: number // in the currency's subunit (cents for USD)
  currency: string
  interval: string // hourly | daily | weekly | monthly | quarterly | biannually | annually
}

export interface PaystackSubscription {
  subscription_code: string
  email_token?: string | null
  status: string
  next_payment_date?: string | null
  plan?: { plan_code?: string } | null
  customer?: { id?: number; customer_code?: string; email?: string } | null
}

export interface PaystackTransaction {
  status: string
  reference: string
  amount: number
  currency: string
  paid_at?: string | null
  metadata?: unknown
  customer?: { id?: number; customer_code?: string; email?: string } | null
}

export class PaystackError extends Error {
  constructor(message: string, readonly httpStatus?: number) {
    super(message)
  }
}

export class PaystackClient {
  constructor(private readonly secret: string, private readonly http: Fetch = fetch, private readonly base = 'https://api.paystack.co') {}

  private async call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
    const res = await this.http(`${this.base}${path}`, {
      method,
      headers: { Authorization: `Bearer ${this.secret}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    })
    const json = (await res.json().catch(() => null)) as { status?: boolean; data?: T } | null
    if (!res.ok || !json?.status) throw new PaystackError(`Paystack ${method} ${path.split('?')[0].replace(/\/[A-Za-z0-9_.=-]{8,}/g, '/:id')} failed (HTTP ${res.status})`, res.status)
    return json.data as T
  }

  getPlan(code: string) {
    return this.call<PaystackPlan>('GET', `/plan/${encodeURIComponent(code)}`)
  }

  initialize(p: { email: string; amount: number; plan: string; reference: string; callback_url: string; metadata: Record<string, string> }) {
    return this.call<{ authorization_url: string; reference: string }>('POST', '/transaction/initialize', p)
  }

  initializeOneTime(p: { email: string; amount: number; currency: string; reference: string; callback_url: string; metadata: Record<string, string> }) {
    return this.call<{ authorization_url: string; reference: string }>('POST', '/transaction/initialize', p)
  }

  verify(reference: string) {
    return this.call<PaystackTransaction>('GET', `/transaction/verify/${encodeURIComponent(reference)}`)
  }

  listSubscriptions(customerId: number) {
    return this.call<PaystackSubscription[]>('GET', `/subscription?customer=${customerId}&perPage=50`)
  }

  getSubscription(code: string) {
    return this.call<PaystackSubscription>('GET', `/subscription/${encodeURIComponent(code)}`)
  }

  manageLink(code: string) {
    return this.call<{ link: string }>('GET', `/subscription/${encodeURIComponent(code)}/manage/link`)
  }
}

/** Paystack signs each webhook body with HMAC-SHA512 keyed by the secret key (x-paystack-signature). */
export function verifyPaystackSignature(rawBody: string, signature: string | null, secret: string) {
  if (!signature || !/^[a-f0-9]{128}$/i.test(signature)) return false
  const expected = createHmac('sha512', secret).update(rawBody).digest()
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'))
}
