import { createHash } from 'node:crypto'

const sha1 = (s: string) => createHash('sha1').update(s).digest('hex')

/** Lowercase, strip accents and punctuation, drop cycle years ("2025", "2025-26", "2025/2026"). */
export function normaliseForKey(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(19|20)\d{2}(\s*[-/]\s*(\d{2}|(19|20)\d{2}))?\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

/**
 * Same programme, same provider -> same key, regardless of cycle year or punctuation.
 * Recurring programmes are one record updated each cycle, not one record per year.
 */
export function dedupeKey(title: string, provider: string): string {
  return sha1(`${normaliseForKey(title)}|${normaliseForKey(provider)}`)
}

/** Host + path of the application URL, used as a secondary duplicate signal. */
export function urlKey(url: string): string {
  try {
    const u = new URL(url)
    return `${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}`.toLowerCase()
  } catch {
    return url.toLowerCase()
  }
}

/** Stable hash of a record's content so unchanged re-imports are skipped. */
export function contentHash(record: Record<string, unknown>): string {
  const stable = JSON.stringify(record, Object.keys(record).sort(), 0)
  return sha1(stable)
}

export function slugFrom(title: string): string {
  return normaliseForKey(title).replace(/ /g, '-').slice(0, 100) || 'opportunity'
}
