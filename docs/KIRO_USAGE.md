# How Kiro was used

This file records actual usage for the Kiroween submission. Entries are added only for things that happened.

## 2026-12-02
- Inspected the sandbox (Node 22, open network) and scaffolded the Next.js, Prisma and Auth.js project.
- Drafted the first application code, then found and corrected data-integrity problems in my own seed data (records marked VERIFIED without checking sources; deadlines from memory). Records are now UNVERIFIED with no deadlines.
- Wrote steering documents: product vision, technical architecture, coding conventions, security, UI/UX, data integrity.
- Wrote 12 specs (requirements, design, tasks) and `docs/PLAN.md`.
- Added hooks (engine tests on save, typecheck on save, seed-integrity guard, secrets check, docs sync) and four role briefs under `.kiro/agents/`.

## Not yet done
- Hooks have not been run in a live Kiro IDE session; their commands are untested.
- No code from the specs has been implemented or tested yet.

## 2026-12-02 (Phase 1)
- Plan approved. Worked through specs 01-03 task lists and ticked only tasks that were run and checked.
- Split Auth.js into an edge-safe config for middleware and a Node config; added role guards, rate limiting, password reset with hashed single-use tokens.
- Replaced the hand-typed country list (189 entries, missing Central Asia, Caucasus, Seychelles and others) with the `i18n-iso-countries` dataset (246 inhabited countries and territories).
- Built progressive onboarding and profile editing from one Zod schema.
- Added Playwright e2e tests (8) and ran them against a production build. A screenshot review then found the main landing CTA rendered white on white; fixed with a button style helper that also removed nine buttons nested inside links.
- Disabled the draft match panel and the assistant on detail pages until Phase 3 replaces them, so no misleading scores are shown.

## 2026-12-02 (Phase 2)
- Worked from specs 04, 05 and 11. Built a Zod import schema that enforces the data-integrity steering rules (no VERIFIED from imports; no deadline or amount without a recorded source), a JSON importer with dry run, dedupe by programme, audit log and duplicate flagging, and moved seed data to `data/opportunities/curated.json`.
- Checked all 15 seed programmes against official pages. Many draft facts were wrong (Leaders Africa length, Wellcome country rules, UN internships "remote", ITC-ILO "fully funded", DAAD amount). Result: 10 PENDING with sources, 5 UNVERIFIED where no official page loaded or eligibility was not checked.
- The real data exposed schema gaps: citizenship-only exclusions (Gates Cambridge), residence-or-citizenship rules (Leaders Africa), and closed-between-rounds programmes. Added fields and updated spec 05, spec 06 and the data-integrity steering.
- A fast-check property ("removing a fact never moves the verdict toward PASS") found a real bug: a missing residence passed an opportunity that excludes some residents. Fixed and added a regression test.
- An e2e test with an Indian time zone found a hydration bug that left server-locale dates on screen. Fixed; added a Brazilian locale test.
- Tests: 43 unit/property/integration (Vitest), 15 end-to-end (Playwright), all passing on a production build.

## 2026-12-02 (Phases 3-6)
- Built the eligibility engine (spec 06) and the matching engine (spec 07) as pure modules, enforced by an ESLint rule that blocks database, framework and network imports in them.
- Property tests cover all nine spec 07 invariants plus one added during the work, run at up to 5,000 cases each. They found:
  - a neutral score of exactly 70 being labelled Strong Match for a profile with almost nothing filled in (fixed: Strong Match now needs real evidence);
  - a time-zone conversion error in the US spring-forward hour (fixed).
- The integration tests found that the checklist builder dropped "CV" because it was too short (fixed).
- Built the assistant behind a provider interface, with a data-only fallback. Unit tests check that the prompt never contains date of birth, name, email or achievements.
- Built the application tracker, the Radar dashboard (every figure from a query), the admin area with three layers of role checks, reports, submissions, duplicates, categories, roles and an audit log.
- Phase 6:
  - An axe-core scan found 40+ contrast failures across public, signed-in and admin pages. Fixed by darkening the grey, warning, success and danger tokens and underlining links inside text; now 0 WCAG A/AA violations on every page scanned at 375px and 1280px.
  - `npm audit` found high advisories in Zod and PostCSS. Upgraded Zod to v4 and the OpenAI SDK to v7, and overrode PostCSS; now 0 production vulnerabilities.
  - Ran the PostgreSQL migration against a real local PostgreSQL 19 server.
- Final state: 131 Vitest tests (unit, property, integration) and 33 Playwright tests pass on a production build; typecheck and lint are clean.
- Not done: the hooks in `.kiro/hooks` have still not run inside a live Kiro IDE session, and CI has not run because the repository is not pushed.

## 2026-12-02 (Phase 7)
- Wrote spec 13 (launch readiness) from the "known limits" in the security review, then implemented it on a separate branch with a pull request so CI runs for the first time.
- Database rate limiter: an integration test fired 25 concurrent requests at a limit of 5 and confirmed exactly 5 got through.
- Email: `Mailer` interface with Resend and a development outbox. The reset e2e test now follows the real emailed link instead of planting a token. That test exposed that the e2e server, a production build, refused the outbox; added a localhost-only opt-in.
- Two-factor sign-in:
  - The TOTP code matches all six RFC 6238 reference vectors.
  - Replay protection is tested with 8 concurrent sign-ins using one code (exactly one succeeds).
  - Admins without it are sent to enrol.
  - Lint caught a function named `use…` being treated as a React hook; renamed.
- Tests: 160 Vitest, 35 Playwright, all passing; 0 accessibility violations; 0 production audit findings.
- First CI run (PR #1): unit tests, lint, build and the PostgreSQL job passed; e2e failed because the CI machine has no `.env`, so Auth.js rejected the localhost host. Fixed in the Playwright server config and confirmed by rerunning locally with the setting removed. Second CI run: green.

## 2026-12-02 (Vercel preparation)
- Merged PR #1 after a green CI run.
- Prepared Vercel hosting:
  - a `vercel-build` script and Vercel-aware defaults for the public URL and proxy trust (per Vercel's header docs);
  - direct and pooled database URLs for Neon;
  - a secret-protected cron route for daily expiry;
  - an optional email reply-to address.
- Rehearsed the Vercel build twice against a real PostgreSQL server with Vercel's variables set. No development accounts were created in either run; the second deploy changed nothing.
- Checked Resend's docs: a Gmail sender cannot be verified, so the guide uses Resend's test sender until a domain is verified.
- Merged PR #2, created `main` from the merged history, and removed the merged feature branches. Changing the default branch to `main` needs the repo owner (the sandbox token cannot edit repository settings).
- Correction: reports since Phase 2 said the seed had 11 listings awaiting review and 4 not verified. The data file has 10 and 5 (Mandela Washington Fellowship is not verified). Found while reviewing the preview screenshots; docs corrected.
- The preview also showed 11 leftover reports in the local database: e2e tests deleted their users but not the reports those users filed. Test cleanup now removes them.

## 2026-12-02 (listings and launch polish)
- Added 11 listings from official pages, including the first hackathon (NASA Space Apps). The seed now has 26: 21 PENDING with sources, 5 UNVERIFIED. Several official pages gave dates for a past round only; those dates were left out and the record marked closed.
- Added a change-password form: it needs the current password, plus a code when two-factor sign-in is on. Changing the password expires unused reset links and writes to the audit log. Writing it showed that password changes do not sign out other devices (sessions are JWTs). This is recorded in the security review.
- Moved PostgreSQL from `prisma db push` to migrations. Tested on a local PostgreSQL server: the migration applies to an empty database, a repeat deploy changes nothing, a schema change without a migration fails the new CI drift check, and a database created with `db push` is adopted with `migrate resolve`.
- Replaced the deprecated `next lint` with the ESLint CLI. Confirmed the engine-purity and React hooks rules still fire.
- Ran the four command hooks by hand (they had never run). All exit 0 on the current code, and the seed guard exits 1 when a listing is set to VERIFIED.
- Wrote the Kiroween submission draft and demo script. While checking the draft against the code, found that the tracker page promised "deadline reminders", but reminders are on screen only. Fixed the page text.
- Owner chose US dollars for amounts. Listings keep the amount the official page states and add an approximate dollar figure from the ECB daily reference rates, with the rate date on the listing page. Currencies the ECB does not publish show the stated amount only.
- Owner chose the MIT licence and the Frankenstein category.
- First Vercel deploy failed: the project had DATABASE_URL but not DATABASE_URL_UNPOOLED, which the PostgreSQL schema requires. The build now works out the direct URL (POSTGRES_URL_NON_POOLING, or DATABASE_URL without Neon's -pooler suffix). Rehearsed the full build against PostgreSQL with only DATABASE_URL set.
- Live browse page returned a server error while the health check passed. The search page validates all settings, and the health check validated none, so an invalid Vercel variable only broke some pages. The build now validates settings first and names any bad variable, and the health check reports whether the settings are valid.

## 2026-12-03 (feature batch 1)
- Owner asked for all remaining features, with outside services left for them to connect. Built each one to switch on when its key is set:
  - deadline reminder emails, sent by the existing daily job: a week before and in the last two days, to confirmed addresses only, never twice for the same deadline;
  - email address confirmation;
  - "sign out everywhere", with password changes and resets now ending every session;
  - Google sign-in;
  - document uploads to private Vercel Blob storage.
- Checked Vercel's docs before choosing storage. Private Blob stores are now generally available, so documents are never publicly reachable.
- `@vercel/blob` pulled in a Zod version with a known high-severity advisory. Overrode it to the app's patched Zod rather than accept the warning.
- Design decisions written down for review:
  - Google sign-in is refused for two-factor accounts, so it can't skip the second factor.
  - Linking Google to an unconfirmed account removes that account's password, which closes the pre-registration takeover route.
  - Confirmation links need a click, because mail scanners open links.
- A browser test found that revoked sessions crashed signed-in pages. Pages render alongside their layout, and middleware can't see revocations. Added `pageSession()` to each page.
- Tests: 187 Vitest (15 new integration tests), 41 Playwright, all passing.

## 2026-12-03 (Pro with Paystack)
- The owner said Stripe doesn't work in Kenya. Checked Paystack's documentation: it accepts Kenyan businesses, can pay out in US dollars, and has a subscriptions API, but M-PESA can't be used for recurring payments. Built Pro on Paystack.
- Pro gives 500 saved listings, effectively unlimited tracked applications, 120 assistant questions an hour, and 500 MB of documents. The pricing page lists features from the same limits the app enforces, and reads the price from the Paystack plan.
- Webhooks only trigger a re-read from Paystack's API. Integration tests cover a replayed "subscription.create" after cancellation and confirm it can't bring Pro back.

## 2026-12-03 (organisation accounts)
- Organisations: a public page, members (an owner adds people by email), and listing submissions on the organisation's behalf. Submissions still go through admin review, and approved listings show "Posted by".
- Admins verify organisations. Changing the name or website removes verification. Unverified pages are hidden from search engines, so they can't be used for spam pages.
- When an owner deletes their account, ownership passes to the longest-standing member. If there are no other members, the organisation is deleted. Listings always stay.

## 2026-12-03 (RSS and Atom feeds)
- Feed items have no eligibility rules, deadlines or countries. Publishing them directly would mean inventing those fields, which the data-integrity steering forbids. So feeds fill an admin review queue, and "Create listing from this" fills in only the title, link and summary.
- Every feed needs a written reuse permission. Feed addresses are limited to public https hosts, checked again on every redirect, with size and time limits. Tests cover a redirect to the cloud metadata address and a response over 1 MB.

## 2026-12-03 (translations)
- Added French, Spanish, Brazilian Portuguese and Swahili. The language comes from a cookie set by the switcher, then the browser's Accept-Language, then English. Signed-in users' choice is also saved to their profile.
- Scope is stated honestly on screen: the drafts cover the navigation, the footer, and the sign-in and registration pages. A note in the chosen language says the other pages and some messages are still English. A native speaker should review the drafts before launch, especially the Swahili.
- A unit test checks every draft has every key of the translated sections. A browser test switches to Swahili and back, and checks that a French browser gets French automatically.

## 2026-12-03 (Gates Foundation and Mercedes-Benz listings)
- The owner asked for Gates Foundation and Mercedes-Benz opportunities. Read the official pages and added three listings, all PENDING:
  - Gates Foundation Grand Challenges, marked closed because its page says no grant calls are open;
  - the Mercedes-Benz Inspire graduate programme, closed because the next application phase isn't announced;
  - Mercedes-Benz Group internships, rolling, since vacancies are posted 2–6 months ahead.
- Left out on purpose:
  - a Gates Foundation internship or fellowship, because the foundation's careers FAQ says it has no foundation-wide programme;
  - the Calestous Juma fellowship, whose last call I found is from 2021.
- The seed now has 29 listings: 24 PENDING, 5 UNVERIFIED.

## 2026-12-03 (curation desk, spec 14)
- The owner pointed out that organisations may not post their own listings, so the Globetunity team has to keep the data current. Wrote spec 14 (requirements, design, tasks) before the code, this time following the spec-first process.
- `/admin` is now a curation desk. It has five work queues, each giving the reason for every item:
  - needs first check, ordered by user demand;
  - re-check due after 30 days;
  - round may have opened;
  - closing in 14 days;
  - broken links.
- Also on the desk:
  - a "Still correct" action that only renews the check date, after a confirmation tick;
  - link-health checks, daily and on demand;
  - searches that found nothing, stored without user details;
  - the most-wanted listings and coverage by category;
  - the last week's work.
- Design choices:
  - sites that block bots (403, 429, 5xx, timeouts) count as "could not confirm", not broken, so real 404s aren't buried;
  - link checks reuse the feed address guard on every redirect.
- Running the desk against real sites found one TLS certificate failure (NASA's application link). It's recorded as "could not confirm", which is the intended result.
- Tests: 225 Vitest (12 new), 47 Playwright (1 new, with axe).
- Vercel preview builds of branches failed because AUTH_SECRET is set for Production only. Previews would also run a branch's migrations against the shared database, so vercel.json now deploys main only; CI tests every pull request.

## 2026-12-03 (custom agents)
- Turned the four role briefs in `.kiro/agents` into Kiro custom agents. Each is Markdown with `name`, `description` and `tools` front matter, following kiro.dev's custom agent docs, and the body is the system prompt. `qa-security` is read-only (`read`, `shell`) and has step-by-step review instructions. The old README moved to `docs/AGENTS.md`, because any `.md` file in `.kiro/agents` is read as an agent.
- Kiro Web loads project agents from the repository when a session starts, so this session couldn't call the new agent by name ("not found in registry"). To use it now, its exact file was run as a general sub-agent's instructions, to review the curation desk change (PR #19).
- The review ran typecheck, lint and the changed tests, read every changed file, and found three real problems:
  1. The link checker could reach internal addresses through a DNS name such as `127.0.0.1.nip.io`, a trailing dot (`localhost.`), or another port. It only checked the host name as text.
  2. The "last 7 days" counts double-counted approved submissions and counted category edits as listing edits.
  3. "Still correct" overwrote who had originally verified a listing, against spec 14 R2.2. The test had hidden this by leaving that field out of its comparison.
- Fixed all three in PR #21:
  - a `safeFetch` that checks the resolved IP inside the connection's own DNS lookup, so the checked address is the one used;
  - only port 443 allowed, and trailing dots stripped;
  - corrected counts;
  - `verifiedBy` left unchanged, with the source page recorded in the audit entry.
  New tests cover each. A live run refused `127.0.0.1.nip.io` and still checked chevening.org. Also took two of the review's smaller notes: the old search entries are now deleted before the slow link check, and the listing id is validated with Zod.
- Tests: 231 Vitest, 47 Playwright.

## 2026-12-03 (iterative improvements, spec 15)
- Added bounded bulk archive selection to the admin opportunities table. It requires confirmation, preserves user tracking data and audits each row.
- Added impact-ranked profile prompts: after onboarding, the dashboard points to the missing fact most likely to improve eligibility checks.
- Rate-limited search requests through the shared database limiter. No-result analytics remain anonymous and privacy-filtered.
- Added dashboard, applications, browse and onboarding catalogue sections. All five locale files have the same keys with English fallback.
- Added a derived freshness score in admin listing rows: Fresh, Due for review, Stale or Link issue. It uses source-read, verification and link-health timestamps without persisting a second copy of the truth.
- Wrote spec 15 before recording these tasks as complete. Tests: 233 Vitest and 47 Playwright.

## 2026-12-03 (operations, archive access, cookies, Europe and PWA)
- Existing admin workflows now have a clear operating model: add listings manually or from an authorised feed, check links automatically, edit missing facts from official pages, verify only after human confirmation, and restore expired/archived records for review. Past-deadline records remain out of public search but remain in the admin opportunity table.
- Added a privacy cookie banner with essential-only or all choices. No advertising or analytics cookies were introduced.
- Added explicit EU, EEA and geographic Europe country sets separately from the broad geographic region map.
- Added a PWA manifest, SVG install icon and a conservative public-only service worker. Authenticated and admin data is never cached.

## 2026-12-03 (green landing page and monetization)
- Reworked the landing hero to a solid forest-green theme with no gradient, a responsive accessible carousel, keyboard controls, pause/play, reduced-motion-friendly behavior, and credited Pexels photos. The carousel is decorative support for the existing CTAs; essential copy remains text.
- Investigated payment choices for a Kenyan operator. Paystack remains the practical integration: Kenyan businesses, KES, international cards and USD settlement are supported; M-Pesa does not support recurring subscriptions. Paddle is a possible later Merchant-of-Record option, but would require a new integration and approval. Lemon Squeezy and PayPal have country/availability uncertainty, so neither replaced Paystack.
- Confirmed and documented the business rule: no applicant or organisation pays to list an opportunity. Paystack remains only for optional applicant Pro productivity features.

## 2026-12-03 (admin usability)
- Made the admin dashboard easier to discover: admins now get a visible Admin button on desktop and an Admin item in the mobile menu.
- Added disclosure semantics (`aria-expanded`, `aria-controls`, `aria-haspopup`) to account and mobile menus.
- Added a responsive admin header, keyboard skip link, active-section styling and `aria-current` to the admin navigation.
- Added mobile admin navigation and accessibility browser tests. Tests: 233 Vitest, 49 Playwright.
