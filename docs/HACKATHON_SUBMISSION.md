# Kiroween 2026 submission draft

Deadline: **4 December 2026, 2:00 pm Pacific Time** (Devpost). No extensions.

Requirements below are taken from AWS's Japanese summary of the official Devpost overview and rules, dated 31 October 2026 ([aws.amazon.com/jp/blogs/news/kiroween-2026](https://aws.amazon.com/jp/blogs/news/kiroween-2026/)). Devpost refused automated access, so check the official pages ([kiroween.devpost.com](https://kiroween.devpost.com/), [rules](https://kiroween.devpost.com/rules)) before submitting. Content was rephrased for compliance with licensing restrictions.

## Checklist

| Requirement | State |
|---|---|
| New project, built during the submission period (from 30 Oct 2026) | Yes. First commit 2 Dec 2026. Uses frameworks and libraries only; no earlier project code. |
| Public GitHub repository | Yes: `allroundedgrowth-commits/globaltunity` |
| Open-source licence file, shown in the repo's About panel | Yes: MIT (`LICENSE`) |
| `/.kiro` directory at the repo root, not in `.gitignore` | Yes: specs, steering, hooks, agent briefs |
| Working app URL, with judge sign-in details if needed | **Blocked on the Vercel deploy** (docs/DEPLOYMENT.md) |
| Text description of features | Draft below |
| Demo video under 3 minutes, on YouTube, showing the app running | **Recorded, not yet on YouTube.** 2:50: docs/video/globetunity-demo.mp4, captions docs/video/globetunity-demo.srt, narration docs/video/narration-script.md. Upload it to YouTube as public and add the link on Devpost. |
| Write-up of how Kiro was used | Draft below; full log in docs/KIRO_USAGE.md |
| One category chosen | Frankenstein |
| Everything in English | Yes |

## Category: Frankenstein

Chosen by the owner on 2 December 2026. Frankenstein rewards stitching together technologies that don't normally go together. Stage 1 of judging is pass/fail on theme fit, so the description must make the case (pitch below).

**Pitch:** Globetunity stitches together parts that usually live apart:
- a deterministic eligibility rules engine, the kind used in benefits or compliance systems;
- a weighted matching engine whose rules are checked by property-based tests;
- an LLM that is only allowed to quote stored, source-cited facts;
- European Central Bank exchange-rate data;
- a human verification workflow with two-factor sign-in and an audit log.

Each part covers another part's weakness. The rules engine never guesses. The LLM explains but never decides. A human confirms the facts both rely on.

## Description (draft)

**Globetunity** helps people anywhere find scholarships, fellowships, internships, grants, competitions and hackathons they can actually apply for, and keep track of their applications.

The problem: opportunity lists are scattered, eligibility rules are buried in long pages, and many aggregator sites show stale deadlines or invent details. Applicants waste time on programmes they cannot enter.

What it does:
- **Search and filter** real listings by category, country, funding, format and deadline.
- **Eligibility check per listing.** A rules engine compares the applicant's profile with each listing's stated rules (open dates, country of residence, citizenship, age, education level, plus stated GPA, experience, skills and field) and labels it Eligible, Strong Match, Potential Match, Eligibility Unknown or Not Eligible, showing the reason for each rule. A missing fact gives "unknown", never a guess.
- **Match score** from field, skills, experience, grades, interests, funding and format. Unknowns cap the score, so a thin profile never looks like a strong match.
- **Assistant** that answers questions about a listing using only the stored record and its source. Without an API key it falls back to answering from the data.
- **Application tracker** with checklists and notes, and a dashboard showing new listings, upcoming deadlines and applications that need attention. Reminders are on screen only; there are no email reminders yet.
- **Data integrity.** Every deadline and amount needs an official source URL and the date it was checked. Imports can never mark a listing verified; only an admin can, and the admin area has two-factor sign-in, reports, duplicate detection and an audit log.

Data: 29 programmes from official pages across all regions, checked on 2–3 December 2026. 24 await admin review with a cited source and 5 are unverified. None is marked verified yet.

Built with Next.js 15, React 19, TypeScript, Prisma with PostgreSQL, Auth.js, Tailwind, Zod, Vitest with fast-check, Playwright with axe-core.

## How Kiro was used (draft)

- **Kiro Web**, Vibe mode, for the whole build: planning, code, tests, data checking, CI fixes and pull requests.
- **Spec-driven development.** 13 specs in `.kiro/specs` (requirements, design, tasks) written and approved before code. Tasks were ticked only after they were run and checked. When real data broke the design (citizenship-only exclusions, residence-or-citizenship rules, programmes closed between rounds), the specs were updated first, then the code.
- **Steering.** Six files in `.kiro/steering`. `data-integrity.md` had the most effect: it turned "never fabricate data" into checkable rules (no VERIFIED from imports, no deadline without a source) that the import schema now enforces.
- **Hooks.** Five hooks in `.kiro/hooks`: engine tests on save, typecheck on save, a seed-integrity guard, a secrets check, and a docs-sync reminder. They have not fired inside a Kiro session, because this Kiro Web workspace loads hooks from the workspace root rather than the repo. Their commands were run by hand on 2 December 2026: all four command hooks exit 0 on the current code, and the seed guard exits 1 when a listing is set to VERIFIED.
- **Custom agents.** Four Kiro custom agents in `.kiro/agents` (backend-data, frontend, intelligence, qa-security), each a Markdown file with `name`, `description` and `tools` front matter and its role as the system prompt. The read-only `qa-security` agent reviewed the curation desk change (PR #19) and found three real problems, fixed in PR #21: the link checker could be steered to internal addresses through a DNS name or a trailing dot, the weekly work counts double-counted approved submissions, and a re-check overwrote who had verified a listing.
- **Property-based testing** (fast-check) on the eligibility and matching engines, up to 5,000 cases per property. It found three bugs that the example tests had missed:
  - a missing residence passed a listing that excluded some residents;
  - a near-empty profile scored exactly 70 and was labelled Strong Match;
  - a time-zone error in the US spring-forward hour.
- **Tools.** The GitHub CLI (`gh api`) was used for pushes, pull requests and CI logs. Playwright drove the end-to-end tests and the screenshot review, which found a white-on-white button and leftover test data. Web fetch was used to read each programme's official page.
- **Mistakes Kiro made and fixed.** The first draft seeded 15 listings marked VERIFIED with deadlines from memory, skipping the plan. It was corrected and the steering rules were written so it cannot recur. Later docs miscounted the seed statuses; this was found in the screenshot review and corrected.

## Judge access

Production does not create the development accounts. Options:
- Judges register a normal account on the live site; this covers search, matching, the assistant and the tracker.
- The admin area needs an admin account with two-factor sign-in. Show it in the video, or create a judge admin account and put its password and recovery codes in the private judges' field on Devpost.

## Bonus prizes to consider

- Bonus Blog Prize: an article published during the submission period that says it was written for Kiroween 2026.
- Social Blitz: a post starting with `#KiroweenHackathon26`.
- Best Startup Project, if the owner is a startup founder.
