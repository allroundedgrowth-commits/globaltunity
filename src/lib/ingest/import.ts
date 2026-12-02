import { opportunityInputSchema, type OpportunityInput } from './schema'
import { contentHash, dedupeKey, slugFrom, urlKey } from './keys'
import type { ImportResult, OpportunitySource } from './types'
import * as db from '@/lib/db/ingest'

const json = (v: unknown[] | null) => (v === null ? null : JSON.stringify(v))

/** Maps validated input to database columns. JSON list encoding stays in this one place. */
function toRow(o: OpportunityInput, categoryId: string) {
  const { category: _c, slug: _s, ...rest } = o
  return {
    ...rest,
    categoryId,
    eligibleCountries: json(o.eligibleCountries),
    eligibleCitizenship: json(o.eligibleCitizenship),
    excludedCountries: json(o.excludedCountries),
    excludedCitizenship: json(o.excludedCitizenship),
    requiredFields: json(o.requiredFields),
    requiredSkills: json(o.requiredSkills),
    // Past closing dates are imported as expired so they never show as active.
    status: o.closingDate && o.closingDate < new Date() ? 'EXPIRED' : 'ACTIVE',
  }
}

async function uniqueSlug(base: string, taken: Set<string>) {
  let slug = base
  for (let n = 2; taken.has(slug) || (await db.slugTaken(slug)); n++) slug = `${base}-${n}`
  taken.add(slug)
  return slug
}

export async function importOpportunities(
  source: OpportunitySource,
  { dryRun = false }: { dryRun?: boolean } = {},
): Promise<ImportResult> {
  const result: ImportResult = {
    source: source.name, dryRun, created: [], updated: [], unchanged: [], invalid: [], possibleDuplicates: [], reverification: [],
  }
  const categories = await db.findCategoryIds()
  const existingUrls = await db.allApplicationUrls()
  const seenKeys = new Set<string>()
  const seenUrls = new Map<string, string>() // urlKey -> slug, within this import
  const reservedSlugs = new Set<string>()

  let index = -1
  for await (const raw of source.records()) {
    index++
    const parsed = opportunityInputSchema.safeParse(raw)
    const title = (raw as { title?: string })?.title
    if (!parsed.success) {
      for (const i of parsed.error.issues) result.invalid.push({ index, title, path: i.path.join('.') || '(record)', message: i.message })
      continue
    }
    const o = parsed.data
    const categoryId = categories.get(o.category)
    if (!categoryId) {
      result.invalid.push({ index, title, path: 'category', message: `Unknown category "${o.category}"` })
      continue
    }

    const key = dedupeKey(o.title, o.providerName)
    if (seenKeys.has(key)) {
      result.invalid.push({ index, title, path: '(record)', message: 'Same title and provider appears twice in this import' })
      continue
    }
    seenKeys.add(key)

    const row = toRow(o, categoryId)
    const hash = contentHash(row as Record<string, unknown>)
    const existing = await db.findByDedupeKey(key)

    // Secondary signal: a different programme sharing an application URL.
    const uk = urlKey(o.applicationUrl)
    const urlMatches = [
      ...existingUrls.filter((e) => e.dedupeKey !== key && urlKey(e.applicationUrl) === uk).map((e) => e.slug),
      ...(seenUrls.has(uk) ? [seenUrls.get(uk)!] : []),
    ]

    let slug: string
    if (!existing) {
      slug = await uniqueSlug(o.slug ?? slugFrom(o.title), reservedSlugs)
      if (!dryRun) await db.createWithAudit({ ...row, slug, dedupeKey: key, contentHash: hash }, source.name)
      result.created.push(slug)
    } else if (existing.contentHash === hash) {
      slug = existing.slug
      result.unchanged.push(slug)
    } else {
      slug = existing.slug
      // Changed content invalidates an admin's verification (spec 10 R3.2).
      const wasVerified = existing.verificationStatus === 'VERIFIED'
      const data = { ...row, contentHash: hash, ...(wasVerified ? { verificationStatus: 'PENDING', lastVerifiedAt: null } : {}) }
      if (!dryRun) await db.updateWithAudit(existing.id, data, source.name, existing.contentHash)
      result.updated.push(slug)
      if (wasVerified) result.reverification.push(slug)
    }

    seenUrls.set(uk, slug)
    if (urlMatches.length) result.possibleDuplicates.push({ slug, matches: [...new Set(urlMatches)], reason: 'same application URL' })
  }
  return result
}
