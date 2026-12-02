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
