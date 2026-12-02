import type { Prisma } from '@prisma/client'
import { findSearchCandidates } from '@/lib/db/opportunities'
import { listFilter, paginate, scalarWhere, sortItems } from '@/lib/search/filter'
import type { SearchParams } from '@/lib/search/params'

/**
 * Scalar filters run in SQL; country, citizenship, education and discipline run in
 * memory because SQLite stores those lists as JSON text. Fine at MVP scale. On
 * PostgreSQL these become array columns and move into SQL without changing this signature.
 */
export async function searchOpportunities(params: SearchParams, now = new Date()) {
  const candidates = await findSearchCandidates(scalarWhere(params, now) as Prisma.OpportunityWhereInput, now)
  const filtered = listFilter(candidates, params)
  return paginate(sortItems(filtered, params.sort), params.page)
}
