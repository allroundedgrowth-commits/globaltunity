# Design: Admin Dashboard

- Routes: `/admin` (quality overview), `/admin/opportunities`, `/admin/opportunities/new`, `/admin/opportunities/[id]`, `/admin/reports`, `/admin/submissions`, `/admin/duplicates`, `/admin/categories`, `/admin/users`.
- `lib/services/admin/*.ts` each start with `requireRole('ADMIN')` (or `SUPER_ADMIN`) so a missed middleware rule still fails closed.
- Forms are server actions with the shared Zod schema and field-level errors.
- Verification dialog: requires `sourceUrl`, shows the fields being attested, writes `verifiedBy`, `lastVerifiedAt`, `verificationStatus=VERIFIED`.
- Re-verification trigger lives in the update service, not the UI.
- New models: `OpportunityReport`, `OpportunitySubmission`, `AuditLog` (see PLAN section 3).
- Delete is soft for opportunities with applications (archive instead); hard delete only when no user data references the record.
