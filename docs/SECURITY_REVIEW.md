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
| 18 | Logging | Logger redacts password, token, secret, cookie, authorization, API key, email and date of birth keys; unit test | Pass |

## Known limits (accepted for the MVP, tracked)

- **Rate limiter is in memory.** Counts reset on restart and are per instance. Replace with Redis or similar before running more than one instance.
- **Without `TRUST_PROXY`, rate limits are site-wide per scope.** Registration then uses a larger site-wide limit. Login, reset and deletion limits are keyed by email or user, so per-account protection still holds.
- **CSP allows `'unsafe-inline'` scripts**, which Next.js hydration needs without a nonce setup. Moving to nonces is a follow-up.
- **No email provider.** Password reset links are only logged in development; in production the request is accepted and a warning is logged. Configure email before launch.
- **No account lockout or 2FA for admins.** Recommended before public launch.
- **`next lint` is deprecated in Next 16.** Lint config will need migrating to the ESLint CLI on upgrade.
