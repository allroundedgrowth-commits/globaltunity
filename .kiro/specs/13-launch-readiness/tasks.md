# Tasks: Launch Readiness

- [x] 1. `RateLimit` table, atomic DB limiter, async call sites, cleanup in expiry. _R1_
- [x] 2. Integration test: concurrent requests never exceed the limit; window resets. _R1.2_
- [x] 3. `Mailer` interface, Resend and outbox transports, reset email template. _R2_
- [x] 4. Unit test for Resend transport with a fake fetch; e2e reset flow reads the outbox. _R2_
- [x] 5. TOTP module with RFC 6238 vectors, replay and window tests. _R3.1, R3.5_
- [x] 6. Encrypted secret storage. _R3.6_
- [x] 7. Security page: enrol with QR, confirm, recovery codes, disable. _R3.1-R3.3, R3.8_
- [x] 8. Login with code or recovery code; `mfa` claim. _R3.4_
- [x] 9. Admin enforcement in middleware, layout and guards; tests. _R3.7_
- [x] 10. Open a PR and report the CI result. _R4_ — PR #1; first run failed on a missing AUTH_TRUST_HOST in the e2e server, fixed; second run green
