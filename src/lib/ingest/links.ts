// Link health for listing URLs (spec 14 R3). Only public https hosts are requested, on every hop.

import { checkFeedUrl } from './feeds'
import { safeFetch } from './safe-fetch'

export type LinkStatus = 'OK' | 'BROKEN' | 'UNSURE'
export interface LinkResult {
  status: LinkStatus
  note: string
}

const MAX_HOPS = 5
const TIMEOUT_MS = 6000

async function request(url: URL, method: 'HEAD' | 'GET', http: typeof fetch) {
  const res = await http(url, {
    method,
    redirect: 'manual',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: 'no-store',
    headers: { 'User-Agent': 'GlobetunityLinkCheck/1.0 (+listing freshness check)', Accept: 'text/html,application/pdf;q=0.9,*/*;q=0.5' },
  })
  // Never read the page; only the status matters.
  await res.body?.cancel().catch(() => undefined)
  return res
}

/** Follows redirects by hand so each new address is checked before it is requested. */
async function follow(start: URL, method: 'HEAD' | 'GET', http: typeof fetch): Promise<{ status: number; final: URL }> {
  let current = start
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    const res = await request(current, method, http)
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location')
      if (!loc) return { status: res.status, final: current }
      current = checkFeedUrl(new URL(loc, current).toString())
      continue
    }
    return { status: res.status, final: current }
  }
  throw new Error('too many redirects')
}

function networkError(e: unknown): LinkResult {
  const err = e as { name?: string; message?: string; cause?: { code?: string } }
  const code = err?.cause?.code ?? ''
  if (code === 'EPRIVATEADDR') return { status: 'UNSURE', note: 'Not checked: the address resolves to a private network' }
  if (code === 'ENOTFOUND' || code === 'EAI_NONAME') return { status: 'BROKEN', note: 'Host not found' }
  if (err?.name === 'TimeoutError' || err?.name === 'AbortError') return { status: 'UNSURE', note: 'No reply within 6 seconds' }
  if (/redirects/.test(err?.message ?? '')) return { status: 'UNSURE', note: 'Too many redirects' }
  if (/public web address|https|username/i.test(err?.message ?? '')) return { status: 'UNSURE', note: 'Redirects to an address that is not public https; not followed' }
  return { status: 'UNSURE', note: `Could not connect${code ? ` (${code})` : ''}` }
}

export async function classifyLink(raw: string, http: typeof fetch = safeFetch): Promise<LinkResult> {
  let url: URL
  try {
    url = checkFeedUrl(raw)
  } catch {
    return { status: 'UNSURE', note: 'Not checked: not a public https address' }
  }
  try {
    let r = await follow(url, 'HEAD', http)
    // Some servers refuse HEAD or answer it wrongly; confirm with GET before deciding.
    if (r.status === 405 || r.status === 501 || r.status === 404 || r.status === 410 || r.status === 403) r = await follow(url, 'GET', http)
    if (r.status >= 200 && r.status < 300) return { status: 'OK', note: r.final.toString() === url.toString() ? `HTTP ${r.status}` : `HTTP ${r.status} after redirect to ${r.final.hostname}` }
    if (r.status === 404 || r.status === 410) return { status: 'BROKEN', note: `Page not found (HTTP ${r.status})` }
    return { status: 'UNSURE', note: `HTTP ${r.status}; the site may block automated checks` }
  } catch (e) {
    return networkError(e)
  }
}

/** Worst result wins: BROKEN over UNSURE over OK. */
export function combine(results: { label: string; r: LinkResult }[]): LinkResult {
  const rank = { OK: 0, UNSURE: 1, BROKEN: 2 } as const
  const worst = results.reduce((a, b) => (rank[b.r.status] > rank[a.r.status] ? b : a))
  return { status: worst.r.status, note: results.map((x) => `${x.label}: ${x.r.note}`).join(' · ').slice(0, 300) }
}
