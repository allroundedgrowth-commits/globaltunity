import type { Prisma } from '@prisma/client'
import { findSearchCandidates } from '@/lib/db/opportunities'
import { listFilter, paginate, scalarWhere, sortItems } from '@/lib/search/filter'
import type { SearchParams } from '@/lib/search/params'
import { sortByMatch, withMatches, type Matched } from './matching'
import type { OpportunityWithCategory, UserProfileData } from '@/types'
import { env } from '@/lib/env'
import { recordSearchMiss } from './curation'
import { rateLimit } from '@/lib/rate-limit'

const isPostgres = () => /^postgres(ql)?:/.test(env().DATABASE_URL)

/**
 * Scalar filters run in SQL; country, citizenship, education and discipline run in
 * memory because SQLite stores those lists as JSON text. Fine at MVP scale. On
 * PostgreSQL these become array columns and move into SQL without changing this signature.
 *
 * With a profile, every result carries a match and "relevance" sorts by it (spec 07).
 */
export async function searchOpportunities(params: SearchParams, profile: UserProfileData | null = null, now = new Date()) {
  // Protect the expensive JSON-list filtering path. This is intentionally site-wide when
  // TRUST_PROXY is false, which is stricter than trusting a forged client IP.
  const allowed = env().NEXT_PUBLIC_APP_URL.startsWith('http://localhost') ? { ok: true } : await rateLimit('search:requests', 300, 60_000, now)
  if (!allowed.ok) return { items: [], total: 0, page: 1, totalPages: 1 }
  const candidates = await findSearchCandidates(scalarWhere(params, now, { insensitive: isPostgres() }) as Prisma.OpportunityWhereInput, now)
  const filtered: OpportunityWithCategory[] = listFilter(candidates, params)
  // Spec 14 R4: count keyword searches that find nothing, so the team knows what to add.
  if (params.q && (params.page ?? 1) === 1 && filtered.length === 0) await recordSearchMiss(params.q, now)
  if (!profile) return paginate(sortItems(filtered, params.sort), params.page)

  const matched = withMatches(filtered, profile, now)
  const sorted: Matched[] = !params.sort || params.sort === 'relevance' ? sortByMatch(matched) : (sortItems(matched, params.sort) as Matched[])
  return paginate(sorted, params.page)
}
