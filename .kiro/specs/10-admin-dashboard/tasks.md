# Tasks: Admin Dashboard

- [x] 1. Add `OpportunityReport`, `OpportunitySubmission`, `AuditLog` models. _R4, R6_
- [x] 2. Admin layout, middleware matcher, `requireRole` in every service. _R1_
- [x] 3. Opportunity list/create/edit/archive/delete. _R2_
- [x] 4. Verification flow with reset-on-edit rule. _R3_
- [x] 5. Reports and submissions queues; user-facing "Report incorrect info" form. _R4.1_ — submissions go through the importer on approval
- [x] 6. Duplicate finder and resolution. _R4.2_
- [x] 7. Data quality overview. _R5_
- [x] 8. Categories CRUD. _R2_
- [x] 9. User role management with last-super-admin guard. _R1.2_
- [x] 10. Tests: every admin route returns 403 or redirect for USER and anonymous; verify sets audit fields; edit resets VERIFIED. _R1, R3, R6_
