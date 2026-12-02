/**
 * Where opportunity records come from. Implementations must only use sources that permit
 * reuse: curated files, official APIs, RSS feeds, approved data providers, or organisation
 * submissions. Unauthorised scraping is out of scope (.kiro/steering/data-integrity.md).
 */
export interface OpportunitySource {
  /** Shown in audit logs, e.g. "file:data/opportunities/seed.json". */
  readonly name: string
  records(): AsyncIterable<unknown>
}

export interface ImportIssue {
  index: number
  title?: string
  path: string
  message: string
}

export interface ImportResult {
  source: string
  dryRun: boolean
  created: string[]
  updated: string[]
  unchanged: string[]
  /** Records that failed validation. Nothing is written for them. */
  invalid: ImportIssue[]
  /** Different records that share an application URL. Flagged for review, never merged. */
  possibleDuplicates: { slug: string; matches: string[]; reason: string }[]
  /** VERIFIED records whose content changed and were returned to PENDING. */
  reverification: string[]
}
