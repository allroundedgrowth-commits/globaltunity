# Requirements: Opportunity Data Management

### R1 Data model
Opportunity records SHALL hold every field listed in the product brief: id, title, provider, category, short and full description, benefits, funding (type, amount, currency), eligible countries, citizenships, excluded countries, education, age, experience, discipline, skills, other conditions, application requirements, opening and closing dates, time zone, official application URL, official source URL, verification status, last verified date, publication status.

### R2 Categories
Categories SHALL be data, not code. Adding a category SHALL require no code change or migration.

### R3 Import pipeline
1. Imports SHALL go through an `OpportunitySource` interface (JSON file, CSV, future API, RSS, organization submission).
2. Imported records SHALL be validated by Zod and saved as `PENDING` or `UNVERIFIED`, never `VERIFIED`.
3. Re-importing the same record SHALL update it by `dedupeKey` instead of creating a duplicate.
4. A dry-run mode SHALL report what would change.
5. Automated collection SHALL use official APIs, feeds or approved providers only. Unauthorized scraping is out of scope.

### R4 Seed policy
The seed SHALL contain only real programmes, all `UNVERIFIED`, with no deadline or amount unless taken from an official page whose URL and check date are recorded.

### R5 Dates and money
Closing dates SHALL be stored as UTC instants with the IANA time zone; amounts SHALL be stored with a currency code.
