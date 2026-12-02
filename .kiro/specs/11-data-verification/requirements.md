# Requirements: Data Verification and Trust

### R1 Statuses
Verification status SHALL be one of Verified, Pending Verification, Unverified, Expired, Archived. Publication status SHALL be Draft, Active, Expired or Archived.

### R2 Display
1. Every opportunity card and page SHALL show its verification status. Only `VERIFIED` records SHALL use the verified style.
2. `VERIFIED` pages SHALL show the last verified date and source link.
3. Unverified records SHALL show a notice to confirm details at the official source.

### R3 Expiry
1. WHEN the closing date has passed THEN the record SHALL be marked expired and SHALL NOT be recommended.
2. Expired records MAY remain viewable and searchable only with an explicit filter.

### R4 Reporting
Signed-in users SHALL report incorrect information with a type (deadline, eligibility, link, funding, other) and a message. Reports SHALL be rate limited and visible to admins.

### R5 Duplicates
The system SHALL flag likely duplicates and SHALL NOT merge or delete automatically.

### R6 Future sources
The design SHALL allow official APIs, RSS feeds, approved data providers and organization submissions through `OpportunitySource` without schema changes. No scraping of sites that have not authorized it.
