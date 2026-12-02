# Design: Opportunity Data Management

- `lib/ingest/types.ts`: `interface OpportunitySource { name: string; fetch(): AsyncIterable<RawOpportunity> }`.
- `lib/ingest/schema.ts`: Zod `opportunityInputSchema`, shared by admin forms, importer and submissions.
- `lib/ingest/import.ts`: `importOpportunities(source, { dryRun })` -> `{created, updated, skipped, errors}`. Logs to `AuditLog`.
- `dedupeKey = sha1(normalize(title) + '|' + normalize(provider))`; secondary check on application URL host+path.
- Data files for curated imports live in `data/opportunities/*.json`, each record with `sourceUrl` and `checkedOn`. The seed script loads them through the same importer.
- CLI: `npm run import -- data/opportunities/file.json --dry-run`.
- Category admin: CRUD on `OpportunityCategory`; slug unique; deactivation hides category but keeps records.
- Expiry job: `markExpired(now)` sets `status=EXPIRED` and `verificationStatus=EXPIRED` where `closingDate < now`. Runs on admin demand and as a scheduled route in deployment.
