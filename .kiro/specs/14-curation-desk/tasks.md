# Tasks: Curation Desk

- [x] 1. Schema: link health columns, `SearchMiss`; PostgreSQL migration. _R3, R4_
- [x] 2. `classifyLink` with the public-https guard on every hop; unit tests with a fake fetch (404, 403, redirect to a private host, DNS failure, HEAD refused). _R3.1-R3.3_
- [x] 3. `curationQueues` with reasons and demand ordering; integration test. _R1_
- [x] 4. `markStillCorrect`: confirmation required, no other field changes, audit entry; integration test. _R2_
- [x] 5. `checkLinks` (daily and manual) and `recordSearchMiss` with the personal-data filter; prune in the daily job; tests. _R3.4, R4.1, R4.2, R4.4_
- [x] 6. `demandAndCoverage` and `recentWork`. _R4.3, R5_
- [x] 7. `/admin` desk page: queue tiles and lists, still-correct form, link check button, demand and coverage, recent work, existing data quality section. _R1-R5_
- [x] 8. Non-admins refused by every new function; e2e: desk loads for the admin, still-correct works, no accessibility violations. _R6_
- [x] 9. Docs and PR with CI result. Also: test servers set `LINK_CHECKS=off` so the e2e cron test never contacts real sites.
