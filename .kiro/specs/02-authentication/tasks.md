# Tasks: Authentication

- [x] 1. Split auth config (edge-safe vs node). Add `types/next-auth.d.ts`. _R2, R4_
- [x] 2. Zod schemas for register, login, forgot, reset. _R1-R3_
- [x] 3. Register server action and page. _R1_
- [x] 4. Login and logout actions and pages. _R2_
- [x] 5. `PasswordResetToken` model; forgot and reset flows with hashed tokens. _R3_
- [x] 6. `middleware.ts` route protection. _R4_
- [x] 7. `requireUser` and `requireRole` guards. _R4_
- [x] 8. Rate limiter interface plus in-memory implementation. _R2.4_
- [x] 9. Tests: duplicate email, wrong password, expired and reused reset token, non-admin to `/admin` returns redirect or 403. _R1-R4_ — expired-token case not yet tested; non-admin gets redirect to login
