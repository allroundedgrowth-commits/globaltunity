# Design: Opportunity Discovery

- `searchParamsSchema` (Zod) in `lib/services/opportunity-search.ts`; page components pass parsed filters only.
- JSON list columns cannot be filtered in SQL under SQLite. Approach: filter scalar columns in SQL (status, category, dates, funding, remote, age, experience), then apply list filters (country, citizenship, discipline) in memory over the SQL result using the same eligibility helpers. Acceptable at MVP size. On Postgres, migrate these to `String[]` with GIN indexes and push filters into SQL. The service signature does not change.
- SQLite `contains` is case-insensitive for ASCII only; note this limit. Postgres will use `mode: 'insensitive'` or full-text search.
- Relevance sort: compute match per row for signed-in users (pure function, cheap), cache nothing in MVP.
- Deadline sort: nulls last, implemented in the service.
- Pagination: server-side, page size 24, stable ordering with id tiebreak.
- Detail page: `getOpportunityBySlug` must not write on read. Move view counting to a separate server action or route called after render.
- Anonymous visitors see eligibility facts only; the match panel prompts sign-up.

## Decisions made during Phase 2
- Country filters use `lib/eligibility/country.ts`, the same code the matching engine will use.
- A residence-only search keeps listings whose only open question is a citizenship exclusion (`EXCLUSION_UNCHECKED`). The filter answers the question asked; the matching engine stays strict.
- A listing with no stated academic field matches any field filter.
- Until Phase 3, "relevance" means: open or rolling rounds first, then PENDING before UNVERIFIED, then soonest deadline, then newest.
- Deadlines render in the browser's time zone and locale through `LocalDateTime`; the provider's own zone is shown alongside. First render is fixed (en-GB, UTC) to avoid a hydration bug found by the e2e test.
