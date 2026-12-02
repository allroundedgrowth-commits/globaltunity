# Globetunity

**Your World. Your Opportunities.** A global platform for discovering scholarships, fellowships, grants, internships and other opportunities, checking eligibility against your profile, and tracking applications. Built for Kiroween 2026.

## Status

Phase 1 of 6 (foundation) is done: registration, login, password reset, role-protected routes, and progressive onboarding for any country. See [`docs/PLAN.md`](docs/PLAN.md) for the full plan and [`.kiro/specs`](.kiro/specs) for per-feature requirements, design and task lists.

Not yet built: match scores (Phase 3), the AI assistant, the application tracker, and the admin dashboard. The 15 seed opportunities are real programmes but are **not yet verified** against official sources and have no deadlines until they are.

## Stack

Next.js 15 (App Router), React 19, TypeScript, Prisma (SQLite in development, PostgreSQL planned for production), Auth.js v5, Tailwind CSS, Zod, Vitest, fast-check and Playwright.

## Run locally

```bash
npm install
cp .env.example .env          # then set AUTH_SECRET: openssl rand -base64 32
npx prisma db push
npm run db:seed               # creates dev accounts, printed in the output
npm run dev
```

## Checks

```bash
npm run typecheck
npx playwright install chromium   # once
npm run test:e2e                  # builds, then runs the end-to-end suite
```

## How Kiro is used

Steering rules live in `.kiro/steering`, specs in `.kiro/specs`, hooks in `.kiro/hooks`, and agent role briefs in `.kiro/agents`. A dated log of actual usage is kept in [`docs/KIRO_USAGE.md`](docs/KIRO_USAGE.md).
