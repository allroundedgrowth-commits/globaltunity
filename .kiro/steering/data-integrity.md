---
inclusion: always
---

# Data Integrity

## Rules for opportunity records
1. Every record needs an official source URL and application URL before it may be `VERIFIED`.
2. `VERIFIED` is set only by an admin action that records `verifiedBy` and `lastVerifiedAt`. Seeds and imports never set it.
3. Do not invent deadlines, amounts, eligibility or URLs. If unknown, store null and show "Not stated".
4. `null` eligibility means "not specified", which the engine treats as unknown, not as open to all. "Open to all countries" is stored explicitly as `["ALL"]`.
5. Past closing date: status moves to `EXPIRED` and the record is excluded from recommendations.
6. Duplicates: detect by normalized title + provider and by application URL host+path. Flag for admin review; do not auto-merge.
7. Users can report incorrect information. Reports are stored and surfaced in the admin data-quality view.

8. `PENDING` = taken from a recorded official page, awaiting admin confirmation. Secondary sources (news, university pages, aggregators) may inform `eligibilityNotes` and `sourceNotes` but never machine-checked fields, and must be named as secondary.
9. Recurring programmes between rounds are `applicationCycle: CLOSED`, not expired. Do not invent the next round's dates.

## Statuses
Verification: `VERIFIED | PENDING | UNVERIFIED | EXPIRED | ARCHIVED`.
Publication: `DRAFT | ACTIVE | EXPIRED | ARCHIVED`.

## Seed data policy
The seed contains real programmes only, all `UNVERIFIED`, with no deadlines until checked against the official page. Each verified record must cite the page used and the date checked.
