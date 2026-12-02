# Design: Launch Readiness

## Rate limiting
- Table `RateLimit(key @id, count, resetAt)`. Code in `lib/db/rate-limit.ts`; `lib/rate-limit.ts` keeps the same call signature but becomes async.
- Atomic increment: `updateMany where key = k AND resetAt > now AND count < limit SET count += 1`. One row updated means allowed. Otherwise either the window is full (reject) or the row is missing or expired (create, or reset an expired row with a conditional `updateMany`), then retry once.
- `markExpired` also deletes counters whose window ended.
- Alternative considered: Redis. Rejected for now because it adds a service; the interface allows swapping later.

## Email
- `lib/email/mailer.ts`: `interface Mailer { send(m: { to, subject, text }) }`. Transports: `ResendMailer` (HTTPS POST to `https://api.resend.com/emails`, injectable `fetch` for tests), `OutboxMailer` (table `EmailOutbox`, dev and test only). `getMailer()` picks Resend when configured, outbox outside production, otherwise `null`.
- E2E tests read the reset link from the outbox, so the real reset flow is tested end to end (the old test planted a token).

## TOTP
- `lib/auth/totp.ts` (pure): base32, HOTP/TOTP per RFC 4226/6238, `verifyTotp(secret, code, now, lastStep)` returning the matched step, window ±1. Tested against RFC 6238 vectors.
- `lib/auth/secret-box.ts`: AES-256-GCM, key = SHA-256(`AUTH_SECRET` + context label).
- User fields: `totpSecret` (encrypted), `totpPendingSecret` (encrypted, during enrolment), `totpEnabledAt`, `totpLastStep`, `recoveryCodes` (JSON array of SHA-256 hashes).
- Login: the credentials provider accepts an optional `code`. With TOTP enabled and no valid code it throws `MfaRequired` (a `CredentialsSignin` subclass with `code = 'mfa_required'`); the login form then shows the code field. The JWT gets `mfa: true` when a second factor was used.
- Enforcement:
  - Middleware `authorized()`: an admin path needs an admin role and `mfa`. Admins without it are redirected to `/account/security?reason=admin`.
  - `requireAdmin()` / `requireRole()` also require `session.user.mfa` and `totpEnabledAt` in the database.
- Enrolment cannot upgrade the current session, so after enabling, the user is asked to sign in again.
- QR code rendered server-side with `qrcode` to SVG, shown as a `data:` image, so it fits the CSP and avoids raw HTML. The text key is shown for manual entry.
- Dev seed gives the dev admin a fixed, documented TOTP secret so local e2e tests can sign in. Production seed never sets one; production admins enrol on first sign-in.
