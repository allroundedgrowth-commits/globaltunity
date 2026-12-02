# Tasks: Opportunity Data Management

- [x] 1. Schema additions: `dedupeKey`, `sourceCheckedAt`, `contentHash`, `eligibilityNotes`, indexes. _R1_
- [x] 2. Zod `opportunityInputSchema` (https-only URLs, currency required with amount). _R1, R5_
- [x] 3. `OpportunitySource` interface and JSON file source. _R3_
- [x] 4. Importer with dry-run, upsert by `dedupeKey`, audit log. _R3_
- [x] 5. Move seed data into `data/opportunities/*.json` and load through the importer. _R4_
- [x] 6. Verification pass: fetch each official page for the 15 records; fill source URL, check date, deadline, eligibility only where stated; leave the rest null. _R4_ — 15 records checked 2026-12-02: 10 PENDING, 5 UNVERIFIED (no official page loaded, or eligibility not checked)
- [x] 7. `markExpired` service. _R5_ — service, `npm run expire`, admin button; scheduling is a deployment step
- [x] 8. Tests: import idempotent, VERIFIED rejected from importer, invalid URL rejected. _R3_
