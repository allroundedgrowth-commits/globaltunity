# Requirements: paid funder application campaigns

## Purpose

Globetunity earns ethical provider-side revenue by charging verified organisations for application campaign management. Opportunity submission, discovery, eligibility checks and applicant access remain free. Payment never changes search rank, verification, matching or editorial featuring.

## Requirements

### R1 — Campaign ownership and trust
1. Only the OWNER of a verified organisation may create, configure, pay for or manage a campaign.
2. A campaign SHALL attach to one ACTIVE, VERIFIED opportunity owned by that organisation.
3. The first release SHALL expose applicant records only to the organisation owner, not every member.
4. Every campaign and decision mutation SHALL re-check ownership in the database.

### R2 — Campaign configuration
1. The owner may set a title, instructions, opening and closing dates, and up to ten custom questions.
2. Question types SHALL be short text, long text, or yes/no, with a required flag.
3. Questions SHALL be frozen after a successful payment.
4. Applicant files are out of scope for the first release.

### R3 — One-time Paystack payment
1. The campaign fee and currency SHALL be selected on the server from environment configuration.
2. Each checkout attempt SHALL create a pending purchase before redirecting to Paystack.
3. Fulfilment SHALL verify reference, amount, currency and metadata against the stored purchase through the Paystack API.
4. Callback and webhook replay SHALL be idempotent and SHALL never extend the campaign.
5. Payment SHALL only activate application intake; it SHALL NOT change Opportunity fields, ranking, featuring or verification.

### R4 — Applicant consent and submission
1. Applying requires a signed-in account and explicit campaign-specific consent.
2. Applicants see the organisation, purpose, fields collected, recipients and 180-day post-close retention period before consent.
3. Answers SHALL be type-checked and length-limited against the frozen questions.
4. One user may submit once per campaign and may withdraw later.
5. Withdrawal SHALL erase answer content immediately while retaining a minimal audit-safe status record.

### R5 — Eligibility screening
1. Screening SHALL use the deterministic eligibility engine, not match score, preferences or AI.
2. The applicant and organisation owner SHALL see the same advisory verdict and criterion explanations.
3. UNKNOWN SHALL remain distinct from failure and SHALL never auto-reject an applicant.
4. Raw date of birth, profile fields and unrelated personal data SHALL not be shown to funders.

### R6 — Review, shortlist and export
1. The owner may mark submitted applications IN_REVIEW, SHORTLISTED or DECLINED and add a bounded decision note.
2. Campaign status changes and owner decisions SHALL be audited without copying answers or profile data into AuditLog.
3. The owner may export a bounded CSV containing applicant identity, submitted answers, advisory screening verdict and decision.
4. CSV cells SHALL be neutralised against spreadsheet formula injection.

### R7 — Retention and boundaries
1. Each submission records a purge date 180 days after campaign close.
2. The daily job SHALL erase answers after the purge date.
3. Listings stay free. Campaign payment SHALL not create a sponsored placement or affect organic results.
4. The platform SHALL not sell applicant data or expose cross-campaign applicant search.
