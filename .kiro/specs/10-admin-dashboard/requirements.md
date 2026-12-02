# Requirements: Admin Dashboard

### R1 Access control
1. All `/admin` pages and `/api/admin` routes SHALL require `ADMIN` or `SUPER_ADMIN`, checked in middleware and in each handler.
2. Role management SHALL require `SUPER_ADMIN`. The last `SUPER_ADMIN` SHALL NOT be demoted or deleted.
3. Admin links SHALL NOT render for ordinary users.

### R2 Opportunity management
Admins SHALL add, edit, delete and archive opportunities, update deadlines, mark expired, and manage categories, using the shared Zod schema.

### R3 Verification
1. An admin SHALL mark a record `VERIFIED` only after entering the official source URL and confirming a check. The system SHALL record `verifiedBy` and `lastVerifiedAt`.
2. Editing eligibility, deadline or application URL of a `VERIFIED` record SHALL reset it to `PENDING`.

### R4 Review queues
1. Admins SHALL review user-reported inaccuracies and submissions, and resolve or reject each.
2. The system SHALL list suspected duplicates by `dedupeKey` and application URL and let an admin archive one record or dismiss the flag.

### R5 Data quality view
Show counts and lists computed from data: unverified, pending, expired, missing deadline, missing source URL, stale verification (older than 90 days), open reports.

### R6 Audit
Every admin mutation SHALL write an `AuditLog` row with actor, action, entity and changes.
