# Requirements: Launch Readiness (Phase 7)

## Introduction
Closes the "known limits" in `docs/SECURITY_REVIEW.md` that do not depend on a hosting or vendor decision.

### R1 Shared rate limiting
1. Rate-limit counters SHALL be stored in the database so limits hold across server instances and restarts.
2. Incrementing a counter SHALL be atomic: concurrent requests SHALL NOT exceed the limit.
3. Expired counters SHALL be removed by the scheduled expiry job.

### R2 Email delivery
1. Outgoing email SHALL go through one `Mailer` interface.
2. WHEN `RESEND_API_KEY` and `EMAIL_FROM` are set THEN email SHALL be sent through that provider.
3. Outside production, without a provider, email SHALL be written to a local outbox table instead of the server log.
4. In production without a provider, the app SHALL NOT pretend to send: it logs a warning and the reset page still gives the same generic reply.
5. Password-reset email SHALL contain only the reset link and an expiry notice; never the password or other account data.

### R3 Two-factor sign-in
1. Any user MAY enable TOTP (RFC 6238, 30-second steps, 6 digits, SHA-1) from `/account/security`.
2. Enrolment SHALL only complete after the user enters a valid code from the new secret.
3. On enrolment the user SHALL receive 10 single-use recovery codes, shown once and stored hashed.
4. WHEN TOTP is enabled THEN sign-in SHALL require a valid code or an unused recovery code.
5. A TOTP code SHALL NOT be accepted twice (replay), and codes from more than one step away SHALL be rejected.
6. TOTP secrets SHALL be stored encrypted (AES-256-GCM, key derived from `AUTH_SECRET`).
7. Users with role `ADMIN` or `SUPER_ADMIN` SHALL NOT reach `/admin` or any admin operation unless TOTP is enabled AND the current session was created with a second factor. Admins without TOTP SHALL be sent to enrol.
8. Disabling TOTP SHALL require the current password and a valid code.

### R4 Verification
The pull request for this phase SHALL run the CI workflow, and its result SHALL be reported.
