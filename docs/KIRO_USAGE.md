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
- Checked all 15 seed programmes against official pages. Many draft facts were wrong (Leaders Africa length, Wellcome country rules, UN internships "remote", ITC-ILO "fully funded", DAAD amount). Result: 11 PENDING with sources, 4 UNVERIFIED where no official page loaded.
- The real data exposed schema gaps: citizenship-only exclusions (Gates Cambridge), residence-or-citizenship rules (Leaders Africa), and closed-between-rounds programmes. Added fields and updated spec 05, spec 06 and the data-integrity steering.
- A fast-check property ("removing a fact never moves the verdict toward PASS") found a real bug: a missing residence passed an opportunity that excludes some residents. Fixed and added a regression test.
- An e2e test with an Indian time zone found a hydration bug that left server-locale dates on screen. Fixed; added a Brazilian locale test.
- Tests: 43 unit/property/integration (Vitest), 15 end-to-end (Playwright), all passing on a production build.
