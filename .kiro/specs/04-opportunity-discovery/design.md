# Design: Opportunity Discovery

- `searchParamsSchema` (Zod) in `lib/services/opportunity-search.ts`; page components pass parsed filters only.
- JSON list columns cannot be filtered in SQL under SQLite. Approach: filter scalar columns in SQL (status, category, dates, funding, remote, age, experience), then apply list filters (country, citizenship, discipline) in memory over the SQL result using the same eligibility helpers. Acceptable at MVP size. On Postgres, migrate these to `String[]` with GIN indexes and push filters into SQL. The service signature does not change.
- SQLite `contains` is case-insensitive for ASCII only; note this limit. Postgres will use `mode: 'insensitive'` or full-text search.
- Relevance sort: compute match per row for signed-in users (pure function, cheap), cache nothing in MVP.
- Deadline sort: nulls last, implemented in the service.
- Pagination: server-side, page size 24, stable ordering with id tiebreak.
- Detail page: `getOpportunityBySlug` must not write on read. Move view counting to a separate server action or route called after render.
- Anonymous visitors see eligibility facts only; the match panel prompts sign-up.
