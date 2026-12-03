# Requirements: Curation Desk

## Introduction
Organisations may not post their own programmes, so Globetunity's own team keeps listings complete and current. The admin home becomes a work queue that shows what needs doing, in priority order, and lets one person clear it quickly without weakening the data-integrity rules (`.kiro/steering/data-integrity.md`).

### R1 Work queues
1. `/admin` SHALL show these queues for active listings, each with a live count and the top items:
   - **Needs first check**: `PENDING` or `UNVERIFIED`, ordered by demand (saves + tracked applications + views), then by closing date.
   - **Re-check due**: the official page was last read more than 30 days ago, or never; oldest first.
   - **Round may have opened**: round status `CLOSED` with an opening date that has passed or is within 14 days.
   - **Closing in 14 days**: closing date within 14 days; soonest first; listings not yet verified are marked.
   - **Broken links**: the last link check found the application or official page missing.
2. The desk SHALL link to open reports, open submissions and new feed items with their counts.
3. Every item SHALL show why it is in the queue (for example "Source last read 45 days ago").

### R2 Quick re-check
1. An admin SHALL be able to record "Checked the official page today, nothing changed" on a listing without opening the editor, only after ticking a confirmation.
2. This SHALL update when the source was last read. For a verified listing it SHALL also renew the verification date. It SHALL NOT change any other field or the verification status.
3. Every re-check SHALL be written to the audit log.
4. Changing any field still goes through the editor, where the existing rule applies: changing a verified field returns the listing to "awaiting review".

### R3 Link health
1. A link check SHALL request each active listing's application and official URLs and record `OK`, `BROKEN` or `UNSURE` with the time and a short reason.
2. `BROKEN` SHALL mean the page is gone (HTTP 404 or 410) or the host does not exist. Responses that sites use to block automated requests (401, 403, 429, 5xx, timeouts) SHALL be `UNSURE`, not `BROKEN`.
3. Only public `https://` hosts SHALL be requested, and every redirect SHALL be checked the same way.
4. The daily job SHALL check the listings checked longest ago; admins MAY run a smaller check from the desk.

### R4 Demand and coverage
1. WHEN a search with keywords returns no results THEN the normalised keywords SHALL be counted, without any user identifier.
2. Keywords that look like an email address or contain six or more digits SHALL NOT be stored.
3. The desk SHALL show the most common no-result searches from the last 30 days, the most saved and tracked listings with their verification status, and active and verified counts per category.
4. Search-miss records older than 90 days SHALL be deleted by the daily job.

### R5 Recent work
1. The desk SHALL show curator activity for the last 7 days (verified, re-checked, added, edited) and the latest audit entries.

### R6 Access
1. Everything in this spec SHALL require an admin session with two-factor sign-in, like the rest of `/admin`.
