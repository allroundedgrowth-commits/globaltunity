# Globetunity

**Your World. Your Opportunities.** Find scholarships, fellowships, grants, internships and other opportunities worldwide, see whether you qualify and why, and track your applications. Built for Kiroween 2026.

## What it does

- **Discover.** Search and filter by country of residence, citizenship, education, field, funding, deadline, age, experience, format and checking status. Every listing shows where its information came from and when it was checked.
- **Qualify.** A deterministic engine compares each listing's stated rules with your profile and returns a 0–100 score and a label (Strong Match, Eligible, Potential Match, Eligibility Unknown, Not Eligible). Each result lists why you match, what needs confirming and why you may not qualify. A failed required rule always means Not Eligible, and missing data is never treated as a pass.
- **Ask.** An assistant answers questions about a listing from the stored record and your eligibility result, keeping facts from the listing apart from AI suggestions. Without an API key it answers from the stored data alone.
- **Apply.** Track applications with a checklist built from the listing's stated requirements, your own deadlines, notes, statuses and the Radar dashboard. Every number on the dashboard is counted from your data.
- **Secure.** Two-factor sign-in with an authenticator app and recovery codes; required for admins.
- **Administer.**
  - Add and edit listings, and verify them against the official source (with an audit trail).
  - Review user reports and submissions.
  - Find possible duplicates.
  - Manage categories and roles.

## Languages

English, with draft French, Spanish, Brazilian Portuguese and Swahili for the navigation, footer, sign-in and registration pages (`messages/*.json`). Other pages are English for now.

## Data policy

The 29 seed programmes are real and were checked against their official pages on 2–3 December 2026. They cover scholarships, fellowships, graduate programmes, internships, research grants, competitions, a hackathon and more, across every region. None is marked verified, because only an administrator can do that. 24 are awaiting review with a cited source; 5 are not verified because no official page could be read or their eligibility rules were not checked. Deadlines and amounts appear only where an official page stated them. See [`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md).

## Run locally

```bash
npm install
cp .env.example .env          # set AUTH_SECRET: openssl rand -base64 32
npx prisma db push
npm run db:seed               # prints the development admin and demo accounts
npm run dev
```

## Checks

```bash
npm run typecheck
npm run lint
npm test                          # unit, property and integration tests (Vitest + fast-check)
npx playwright install chromium   # once
npm run test:e2e                  # builds, then runs the browser suite, including accessibility scans
```

## Stack

Next.js 15 (App Router), React 19, TypeScript, Prisma (SQLite for development, PostgreSQL for production), Auth.js v5, Tailwind CSS, Zod 4, Vitest, fast-check, Playwright, axe-core.

## Docs

- [`docs/PLAN.md`](docs/PLAN.md): architecture, schema, matching method, milestones and current status
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md): PostgreSQL, environment variables, hosting steps
- [`docs/SECURITY_REVIEW.md`](docs/SECURITY_REVIEW.md): checks run and known limits
- [`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md): import rules and how to add sources
- [`docs/KIRO_USAGE.md`](docs/KIRO_USAGE.md): how Kiro was used, entry by entry
- [`docs/HACKATHON_SUBMISSION.md`](docs/HACKATHON_SUBMISSION.md): Kiroween 2026 checklist and submission text
- [`docs/video/globetunity-demo.mp4`](docs/video/globetunity-demo.mp4): the 2:50 demo video, with [captions](docs/video/globetunity-demo.srt) and [narration](docs/video/narration-script.md)
- [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md): planning script for the demo video
- [`.kiro/`](.kiro): steering rules, 13 specs (requirements, design, tasks), hooks, agent briefs

## Not done yet

- Not deployed yet. Vercel with Neon PostgreSQL is set up; the deploy steps are in docs/DEPLOYMENT.md. CI runs on every pull request.
- No email provider is configured: set `RESEND_API_KEY` and `EMAIL_FROM` before launch. In development, emails go to the `email_outbox` table.
- Optional integrations switch on when their keys are set: Google sign-in (`AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`), document uploads (a private Vercel Blob store), the AI assistant (`OPENAI_API_KEY`). See docs/DEPLOYMENT.md.

## Licence

MIT. See [`LICENSE`](LICENSE).
