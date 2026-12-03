// RSS 2.0, RSS 1.0 and Atom parsing, and a cautious fetcher. Pure parsing is unit tested.

import { XMLParser } from 'fast-xml-parser'
import { safeFetch } from './safe-fetch'

export interface ParsedFeedItem {
  guid: string
  title: string
  link: string
  summary: string | null
  publishedAt: Date | null
}

const MAX_ITEMS = 100
const asArray = <T,>(v: T | T[] | undefined | null): T[] => (v == null ? [] : Array.isArray(v) ? v : [v])

function text(v: unknown): string {
  if (v == null) return ''
  if (typeof v === 'string' || typeof v === 'number') return String(v)
  if (typeof v === 'object' && '#text' in (v as Record<string, unknown>)) return String((v as Record<string, unknown>)['#text'])
  return ''
}

/** Plain text from feed HTML: tags dropped, whitespace collapsed. Never rendered as HTML. */
export function plainText(html: string, max: number) {
  const t = html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t
}

function httpsLink(v: string) {
  try {
    const u = new URL(v.trim())
    return u.protocol === 'https:' ? u.toString() : null
  } catch {
    return null
  }
}

function date(v: unknown) {
  const d = new Date(text(v))
  return Number.isNaN(d.getTime()) ? null : d
}

function atomLink(links: unknown): string {
  const all = asArray(links as Record<string, string> | Record<string, string>[])
  const alt = all.find((l) => typeof l === 'object' && (!l['@_rel'] || l['@_rel'] === 'alternate')) ?? all[0]
  return typeof alt === 'object' ? alt?.['@_href'] ?? '' : text(alt)
}

/** Items with an https link only (listings require https). At most 100 items. */
export function parseFeed(xml: string): ParsedFeedItem[] {
  const doc = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_', processEntities: true, htmlEntities: true, trimValues: true }).parse(xml)
  const raw: { title: unknown; link: string; guid: unknown; summary: unknown; date: unknown }[] = []
  if (doc?.rss?.channel) {
    for (const i of asArray(doc.rss.channel.item)) raw.push({ title: i.title, link: text(i.link), guid: i.guid, summary: i.description ?? i['content:encoded'], date: i.pubDate ?? i['dc:date'] })
  } else if (doc?.feed) {
    for (const e of asArray(doc.feed.entry)) raw.push({ title: e.title, link: atomLink(e.link), guid: e.id, summary: e.summary ?? e.content, date: e.published ?? e.updated })
  } else if (doc?.['rdf:RDF']) {
    for (const i of asArray(doc['rdf:RDF'].item)) raw.push({ title: i.title, link: text(i.link), guid: i['@_rdf:about'], summary: i.description, date: i['dc:date'] })
  } else {
    throw new Error('Not an RSS or Atom feed')
  }
  const out: ParsedFeedItem[] = []
  for (const r of raw) {
    const link = httpsLink(r.link)
    const title = plainText(text(r.title), 300)
    if (!link || !title) continue
    out.push({ guid: (text(r.guid) || link).slice(0, 500), title, link, summary: plainText(text(r.summary), 1000) || null, publishedAt: date(r.date) })
    if (out.length >= MAX_ITEMS) break
  }
  return out
}

/**
 * Rejects non-https URLs, other ports, and hosts that name a private network or are IP literals.
 * The IP each connection really uses is checked again by safeFetch (safe-fetch.ts).
 */
export function checkFeedUrl(raw: string): URL {
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    throw new Error('Enter a full feed address')
  }
  if (u.protocol !== 'https:') throw new Error('Feed addresses must use https://')
  if (u.username || u.password) throw new Error('Feed addresses must not contain a username or password')
  if (u.port && u.port !== '443') throw new Error('Feed addresses must use the standard https port')
  // A trailing dot ("localhost.") names the same host; strip it before the name checks.
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '')
  const privateName = h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal') || !h.includes('.')
  const ipv4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(h)
  const ipv6 = h.includes(':')
  if (privateName || ipv4 || ipv6) throw new Error('Use the feed’s public web address, not an IP address or internal host')
  return u
}

const MAX_BYTES = 1024 * 1024

/** Fetches a feed: https only, up to 3 checked redirects, 10-second timeout, 1 MB cap. */
export async function fetchFeed(url: string, http: typeof fetch = safeFetch): Promise<string> {
  let current = checkFeedUrl(url)
  for (let hop = 0; hop < 4; hop++) {
    const res = await http(current, { redirect: 'manual', signal: AbortSignal.timeout(10_000), headers: { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9' }, cache: 'no-store' })
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location')
      if (!loc) throw new Error(`Redirect without a location (HTTP ${res.status})`)
      current = checkFeedUrl(new URL(loc, current).toString())
      continue
    }
    if (!res.ok) throw new Error(`The feed returned HTTP ${res.status}`)
    if (Number(res.headers.get('content-length') ?? 0) > MAX_BYTES) throw new Error('The feed is larger than 1 MB')
    const reader = res.body?.getReader()
    if (!reader) return ''
    const chunks: Uint8Array[] = []
    let size = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_BYTES) {
        await reader.cancel()
        throw new Error('The feed is larger than 1 MB')
      }
      chunks.push(value)
    }
    return new TextDecoder().decode(Buffer.concat(chunks))
  }
  throw new Error('Too many redirects')
}
