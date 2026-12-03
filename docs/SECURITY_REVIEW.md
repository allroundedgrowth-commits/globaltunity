# Security review

Date: 2026-12-02. Scope: the whole application at the Phase 6 commit. Method: the checks below were run, not just read. Re-run them before each release (spec 12 R3).

## Results

| # | Check | How it was checked | Result |
|---|---|---|---|
| 1 | No secrets in the repository | `git ls-files` for `.env`, `.db`, `.pem`; `git grep` for API-key and private-key patterns | None found. `.env` is gitignored; `.env.example` has placeholders only. |
| 2 | Admin routes and operations reject non-admins | Integration test calls all 15 admin service functions as anonymous (expect `UNAUTHENTICATED`) and as `USER` (expect `FORBIDDEN`); e2e test opens `/admin` as a user and anonymously | Pass. Three layers: middleware, admin layout (reads role from DB), every service function (reads role from DB). |
| 3 | Stale or forged role claims | Integration test with a session claiming `SUPER_ADMIN` for a `USER` row | Rejected: roles are re-read from the database. |
| 4 | Role management | Integration test: admin cannot change roles; last super admin cannot be demoted; account deletion refuses the last super admin | Pass |
| 5 | Users cannot reach other users' data | Integration test: user B cannot update, edit, re-checklist or delete user A's application; e2e: B gets 404 on A's application page | Pass. All application queries are scoped by the session user id. |
| 6 | Input validation on every mutation | Listed every `'use server'` file; each validates with Zod and calls a guard. `lib/admin/actions.ts` delegates to services that validate and guard. Assistant API validates its body. | Pass |
| 7 | No raw HTML from user or AI text | `grep` for `dangerouslySetInnerHTML` / `innerHTML`: none. e2e sends an `<img onerror>` payload to the assistant and checks it renders as text. | Pass |
| 8 | No SQL injection surface | Only raw query is the tagged `SELECT 1` health check; everything else is Prisma | Pass |
| 9 | Rate limits | Login, registration, password reset, account deletion, assistant, reports. Unit test for the limiter. | Pass, with the limits noted below |
| 10 | Forwarded-IP spoofing | `X-Forwarded-For` is ignored unless `TRUST_PROXY=true`; unit test | Pass |
| 11 | Password reset | Tokens are 32 random bytes, stored as SHA-256, single use, 60-minute expiry, all outstanding tokens invalidated on use, same response for unknown emails. e2e covers reuse and expiry. | Pass |
| 12 | Test-only settings cannot reach production | `RATE_LIMIT_SCALE` is refused by env validation unless the app URL is localhost; unit test | Pass |
| 13 | Seed credentials | Production seed refuses to create accounts without `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD` and requires 12+ characters | Pass |
| 14 | AI data minimisation | Unit test: prompt never contains date of birth, achievements, name or email; age is sent as a 5-year band | Pass |
| 15 | Security headers | e2e checks CSP (`frame-ancestors 'none'`, same-origin only), `nosniff`, `X-Frame-Options: DENY`, no `X-Powered-By`, and that pages still hydrate under the CSP. HSTS is set in production. | Pass |
| 16 | Dependency vulnerabilities | `npm audit --omit=dev` | 0 after upgrading Zod to v4, OpenAI SDK to v7, and overriding PostCSS to 8.5.34 (Next 15 pins an older 8.x). |
| 17 | Outbound links | All external links use `target="_blank" rel="noopener noreferrer"`; stored URLs must be `https://` | Pass |
| 19 | Two-factor sign-in (Phase 7) | RFC 6238 test vectors; replay, ±1-step window and malformed-input tests; 8 concurrent sign-ins with one code: exactly 1 succeeds; recovery codes single use; secrets sealed with AES-256-GCM; e2e: unenrolled admin is sent to enrol, password alone refused, wrong code refused | Pass |
| 20 | Admin access needs a second factor | Integration: admin session without the factor, and admin with the claim but 2FA turned off in the database, both rejected. Middleware, admin layout and every admin service check it. | Pass |
| 21 | Shared rate limiting (Phase 7) | Integration test on the database limiter: 25 concurrent requests against a limit of 5 let exactly 5 through; windows reset; ended windows pruned | Pass |
| 22 | Reset email | e2e follows the real link from the email outbox; reply is identical for unknown emails and no mail is written for them; provider errors never echo the message body | Pass |
| 18 | Logging | Logger redacts password, token, secret, cookie, authorization, API key, email and date of birth keys; unit test | Pass |

## Known limits (accepted for the MVP, tracked)

Closed in Phase 7: the in-memory rate limiter (now in the database), the missing email path (now a `Mailer` with Resend and a dev outbox), and admin 2FA (now required).

- **Rate limits without `TRUST_PROXY` are site-wide per scope.** Registration then uses a larger site-wide limit. Login, reset and deletion limits are keyed by email or user, so per-account protection still holds.
- **Rate limiting adds database writes** to sign-in, reset and assistant requests. Fine at MVP traffic; move to Redis behind the same function if it becomes a bottleneck.
- **CSP allows `'unsafe-inline'` scripts**, which Next.js hydration needs without a nonce setup. Moving to nonces is a follow-up.
- **No email provider is configured yet.** In production without `RESEND_API_KEY`/`EMAIL_FROM`, reset requests get the normal reply but no email is sent, and a warning is logged.
- **Rotating `AUTH_SECRET` invalidates stored TOTP secrets** (they are sealed with a key derived from it); users would need to re-enrol.
- **Session revocation is checked by the app, not the middleware.** Changing or resetting a password, or "Sign out everywhere", bumps `User.sessionVersion`; every server-side session check compares it and ends stale sessions. Middleware runs without database access, so it still lets a revoked cookie through to the page, which then redirects to sign-in (`pageSession()`), and server actions and routes refuse it.
- **Google sign-in** is refused for accounts with two-factor sign-in (it would skip the second factor), and never counts as two-factor, so admins still need password and code. Linking Google to an existing account whose email was never confirmed removes that account's password and ends its sessions, because whoever registered the address may not own it.
- **Documents** are stored in a private Vercel Blob store and served only through `/api/documents/[id]` after an ownership check (404 for everyone else), as attachments with `nosniff` and `no-store`. File type is checked by content, not only by name. Uploads are same-origin only, 4 MB each, 10 per application, 50 MB per user.
- **Email confirmation links** open a page with a button rather than confirming on load, so mail scanners that follow links don't use them up. Reminder emails go only to confirmed addresses.
- **No lockout beyond rate limits**: 8 sign-in attempts per account per 15 minutes, which also bounds guessing of 6-digit codes.
- **Lint runs through the ESLint 8 CLI** with `.eslintrc.json` (moved off the deprecated `next lint`). Upgrading to ESLint 9 will need a flat config.
- **Payments (Paystack).** Webhooks are checked with Paystack's HMAC-SHA512 signature. They never grant anything directly: each one makes the app re-read the subscription from Paystack's API, so a replayed or reordered webhook cannot switch Pro back on. Checkout returns are verified with Paystack's transaction API and must belong to the signed-in user. If the subscription doesn't exist yet, only a payment from the last two days gives a temporary Pro period. Card details never reach this app.
- **Organisations.** Every change checks membership in the service layer: only the owner edits details or manages members, and only members can submit on the organisation's behalf. An organisation page never gives its listings verified status; listings follow the normal review. Unverified organisation pages are `noindex`, and their website links are `nofollow`.
- **Outbound requests (feeds, link checks)** go through `safeFetch`, which refuses names that resolve to non-public addresses at connection time, on every redirect. Found by the `qa-security` custom agent's review of PR #19 and fixed in PR #21.
- **Open notes from that review:** the public search page has no rate limit, so anyone can add entries to the admins' "searches with no results" list; the personal-data filter misses emails without a dot after `@`; a full DNS outage during the daily link check would mark links broken.
- **Bulk archive** is bounded at 50 IDs, requires the normal admin/MFA guard, never permanently deletes records, and writes one audit entry per archived listing.
- **Search requests** are limited by the database-backed shared limiter; no-result terms remain anonymous and reject obvious emails and long numeric strings.
