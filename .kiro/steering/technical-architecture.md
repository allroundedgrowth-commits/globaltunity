---
inclusion: always
---

# Technical Architecture

## Stack
- Next.js 15 (App Router) + React 19 + TypeScript (strict). One deployable for UI and API.
- Prisma 5.22 ORM. SQLite for local development; target PostgreSQL for production.
- Auth.js (next-auth 5 beta) with credentials provider, JWT sessions, role in token.
- Tailwind CSS 3 with design tokens in `tailwind.config.ts`.
- Zod for all input validation at API and server-action boundaries.
- Vitest + fast-check for tests.
- OpenAI via server only. The assistant must degrade to a rule-based answer without a key.

## Layering (dependencies point downward only)
```
app/ (routes, pages)  ->  components/  ->  lib/services  ->  lib/db  ->  Prisma
                                              ^
                       lib/eligibility, lib/matching  (pure, no I/O)
```
- `src/lib/eligibility` and `src/lib/matching` are pure TypeScript with no database, network or framework imports. They are testable in isolation.
- `src/lib/db` is the only code that imports Prisma.
- Pages and routes call services; they hold no business rules.

## Known SQLite constraints
Enums and arrays are not supported. Enum-like values are `String` validated by Zod and TypeScript unions. List fields are JSON strings parsed in `lib/db`. On PostgreSQL migration, convert these to native enums and `String[]`/`Json`. Keep all parsing in `lib/db` so only one layer changes.

## Time and money
- Store timestamps in UTC. Store the opportunity's IANA `timeZone` alongside the closing date.
- Display deadlines in the viewer's time zone using `Intl.DateTimeFormat`.
- Store amount plus ISO 4217 currency. Conversion goes through a `CurrencyRateProvider` interface; no rates are hardcoded.

## Ingestion
Opportunities enter through an `OpportunitySource` interface (manual admin entry, CSV/JSON import, official API, RSS, organization submission). No unauthorized scraping. Every import lands as `PENDING` or `UNVERIFIED`, never `VERIFIED`.

## Errors and logging
Return typed errors from services. API routes map them to status codes. Log with a small `logger` wrapper; never log passwords, tokens or full profiles.
