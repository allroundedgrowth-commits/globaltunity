# Design: Curation Desk

## Data
- `Opportunity`: `linkStatus` (`OK | BROKEN | UNSURE`, null = not checked), `linkCheckedAt`, `linkNote`.
- `SearchMiss`: `query` (unique, normalised), `count`, `firstSeenAt`, `lastSeenAt`.
- Migration `20261203040000_curation_desk` adds only nullable columns and one table.

## Modules
- `src/lib/ingest/links.ts` (pure apart from the injected `fetch`): `classifyLink(url, http)` reuses the feed URL guard (`checkFeedUrl`) on the first request and on every redirect, up to 5 hops; it tries `HEAD`, then `GET` if the server refuses `HEAD`. Timeout 6 s.
- `src/lib/ingest/safe-fetch.ts` (added after review): the default `fetch` for links and feeds. Its DNS lookup refuses any name that resolves to a private, loopback, link-local, CGNAT, unique-local or reserved address, and the check runs inside the connection's own lookup, so the checked address is the one used. `checkFeedUrl` also strips a trailing dot and allows only port 443.
- `src/lib/services/curation.ts`: `curationQueues`, `markStillCorrect`, `checkLinks`, `recordSearchMiss`, `demandAndCoverage`, `recentWork`. Every exported function except `recordSearchMiss` and the cron entry calls `requireAdmin()`.
- Queues sort in memory after one query each. This is fine for thousands of listings; past that, move the demand sort into SQL.

## Flows
- **Still correct**: client form with a confirmation checkbox → server action → `markStillCorrect` → `sourceCheckedAt = now` (and `lastVerifiedAt`, `verifiedBy` if already verified) → audit `RECHECK`.
- **Search miss**: `searchOpportunities` calls `recordSearchMiss` only for page 1 with keywords and zero results. Failures are logged and never break search.
- **Daily job** (`/api/cron/expire`): also `checkLinks({ limit: 100 })` and deletes search misses older than 90 days.
- **Manual link check**: up to 20 listings, 5 at a time, so the request stays well under a minute.

## Decisions
- `UNSURE` exists because many official sites block bots with 403. Flagging those as broken would bury the real 404s.
- The quick action only confirms that nothing changed. Any change goes through the editor, so the "changing a verified field returns it to review" rule cannot be bypassed.
- Search misses are stored without user ids, and with obvious personal data filtered out, so the table needs no consent step.
