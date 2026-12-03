# Globetunity: Architecture and Implementation Plan

Status: approved 2026-12-02; phases 1-6 implemented. See section 9 for what is done and what is not.

## 1. Current state (honest inventory)

| Area | State |
|---|---|
| Tooling | Node 22, npm, Python 3.11 available. Open internet. Git and gh CLI configured. |
| Scaffold | Next.js 15, React 19, TS, Tailwind 3, Prisma 5.22 (SQLite), next-auth 5 beta, Vitest installed. |
| Database | Schema created (users, profiles, opportunities, categories, saved, applications, recently viewed). Seeded with 15 real programmes, all `UNVERIFIED`, no deadlines. |
| Code written, never compiled | Types, db layer, first-draft matching engine, assistant, UI primitives, navbar/footer, landing page, opportunities list and detail pages. |
| Known defects | Engine category logic wrong; save and assistant routes missing; landing page has hardcoded stats and a sample match card; `dangerouslySetInnerHTML` in chat; no auth pages, middleware, dashboard, profile, admin. |
| Not started | Reports, duplicates, import pipeline, RBAC, tests, deployment. |

The existing code is a draft. Phase 1 compiles it, then replaces the engine and removes defects before anything else is built on top.

## 2. Architecture

Single Next.js app, layered as in `.kiro/steering/technical-architecture.md`.

```
src/
  app/                 routes: (public), (auth), (app) dashboard/profile/applications, admin, api
  components/          ui primitives + feature components
  lib/
    eligibility/       pure: rule evaluation per requirement -> PASS|FAIL|UNKNOWN
    matching/          pure: gates + preference scoring + explanation builder
    services/          use-cases: opportunities, profile, applications, radar, assistant, admin, reports
    db/                Prisma access, JSON field parsing
    ai/                provider interface, prompt builder, rule-based fallback
    auth/              config, session helpers, requireRole
    ingest/            OpportunitySource interface, JSON/CSV importer, dedupe
    i18n/              message catalogue, locale helpers
    money/             CurrencyRateProvider interface
    entitlements/      plan -> feature flags
```

Why this stack: one language and one deployable keeps a small team fast; server components reduce client code; Prisma gives a relational model that moves from SQLite to Postgres by changing the provider and converting JSON columns. Alternatives considered: Supabase (bundles auth and storage, but hides business rules and ties us to a vendor early) and a separate API service (extra deployment surface not needed for the MVP).

## 3. Database schema

Existing tables stay. Changes required:

| Change | Reason |
|---|---|
| `Opportunity.eligibleCountries` etc.: keep JSON, document `null` = not specified, `["ALL"]` = explicit open | Engine must not treat null as open |
| Add `Opportunity.eligibilityNotes`, `disciplines`, `applicationRequirements` (JSON list for checklist seeding) | Checklist generation, detail page |
| Add `Opportunity.verifiedSourceCheckedAt`, `verifiedBy` (exists), `contentHash`, `dedupeKey` | Verification audit, duplicate detection |
| Add `Opportunity.fundingCurrency` required when `fundingAmount` set | Money integrity |
| New `OpportunityReport` (id, opportunityId, userId?, type, message, status, createdAt, resolvedBy) | User-reported inaccuracies |
| New `OpportunitySubmission` (organization/user submitted, payload JSON, status) | Review queue; later org accounts |
| New `AuditLog` (actorId, action, entity, entityId, diff JSON, createdAt) | Admin accountability |
| New `Notification`/`Reminder` derived at read time for MVP; table deferred | Avoid scope creep |
| New `PasswordResetToken` (hashed token, expiry, used) | Password recovery |
| `UserProfile.timeZone`, `locale`, `displayCurrency` | Globalization |
| `UserProfile.dateOfBirth` kept; age computed, never stored | Privacy |
| `Application.checklistJson` -> typed items validated by Zod | Integrity |
| `User.plan` (`FREE|PRO|ORG`), `Organization` + membership deferred | Monetization readiness without payments |
| Indexes: opportunity (status, closingDate), (verificationStatus), (dedupeKey); application (userId, status) | Query speed |

## 4. Eligibility rules (`lib/eligibility`)

Each requirement is evaluated independently and returns `PASS | FAIL | UNKNOWN | NOT_STATED` with a reason code and human message. Pure function: `evaluateEligibility(opportunity, profile, now)`.

Hard requirements (can disqualify):
1. **Availability**: status not DRAFT/ARCHIVED/EXPIRED; closing date not passed (compared in UTC against the stored instant). Opening date in future -> `UNKNOWN` with note "not yet open".
2. **Excluded countries**: residence or citizenship in the exclusion list -> FAIL, even if `ALL`.
3. **Country of residence**: list contains `ALL` -> PASS; list present -> PASS/FAIL by membership; profile country missing -> UNKNOWN; list `null` -> UNKNOWN.
4. **Citizenship**: only evaluated when the opportunity states it. Same logic.
5. **Education level**: ordered scale SECONDARY < UNDERGRADUATE < POSTGRADUATE < PHD < POSTDOC. PROFESSIONAL and OTHER are not on the scale, so they return UNKNOWN when a bound exists. (The draft code treated them as ordered; that is a bug.)
6. **Age**: computed from date of birth at the closing date (fallback: today). Missing DOB -> UNKNOWN.
7. **Other explicit mandatory flags** (`otherRequirements` is free text and is never parsed into a pass/fail).

Stated requirements (can lower a match but do not disqualify on their own, because providers apply them with discretion): GPA, minimum experience, required skills, required fields.

`NOT_STATED` means the opportunity gives no rule. It never counts as a pass or a failure but is listed under "Not stated by provider".

## 5. Matching methodology (`lib/matching`)

Input: eligibility results + profile + opportunity. Output: `{ score, category, factors, whyMatch, needsConfirmation, whyNotQualify }`.

**Category (decided first, from eligibility, never from the score):**
1. Any hard requirement FAIL -> `NOT_ELIGIBLE`, score 0.
2. Else any hard requirement UNKNOWN -> `ELIGIBILITY_UNKNOWN`. Score is computed but capped at 59.
3. Else (all hard PASS or NOT_STATED):
   - a stated requirement FAILs -> `POTENTIAL_MATCH`
   - else score >= 70 -> `STRONG_MATCH`
   - else -> `ELIGIBLE`

**Score (0-100 integer) = weighted preference alignment, only over criteria that can be evaluated; weights are renormalised so missing data does not silently inflate or deflate the score:**

| Criterion | Weight |
|---|---|
| Field of study and research interests vs disciplines | 25 |
| Skills overlap | 20 |
| Experience vs minimum | 15 |
| Academic performance vs GPA | 10 |
| Preferred categories | 10 |
| Funding preference (fully/partial) | 10 |
| Location/format preference (remote, in-person, international, preferred countries) | 10 |

Hard-pass baseline: when all hard requirements pass, base score is 40 and preference alignment fills the other 60 points. Unevaluable criteria are excluded from the denominator and listed under "needs confirmation".

**Invariants (property-based tests, fast-check):**
1. Any hard FAIL gives NOT_ELIGIBLE and score 0 for every possible profile preference.
2. Any hard UNKNOWN never yields ELIGIBLE or STRONG_MATCH, and score <= 59.
3. Score is an integer in [0, 100].
4. Deterministic: same inputs and `now` give identical output.
5. Excluded country always FAILs, including when eligible list is `ALL`.
6. Removing a profile field never turns UNKNOWN or FAIL into PASS.
7. Adding a preference that aligns never lowers the score (monotonic).
8. Past closing date always gives NOT_ELIGIBLE.
9. Every non-PASS hard result appears in `needsConfirmation` or `whyNotQualify`.

## 6. User journeys

1. **Visitor**: landing -> browse/search/filter -> detail page (sees "Sign up for your match") -> official link.
2. **Register**: sign up -> 5 short onboarding steps (country; education; background; entrepreneurship; preferences), each skippable -> dashboard.
3. **Discover**: browse -> sorted by relevance with match chips -> detail -> why match / needs confirmation / may not qualify -> ask assistant -> save.
4. **Apply**: save -> start application (checklist seeded from stated requirements) -> status updates -> record submission date and outcome.
5. **Radar**: dashboard counts from queries: new matches since last visit, deadlines in 14 days, applications needing action, new fully funded matches.
6. **Admin**: sign in -> add/edit opportunity -> verify against official source (records who and when) -> resolve reports -> review duplicates -> expire stale -> manage roles.
7. **Recovery**: forgot password -> emailed single-use token (dev: logged) -> reset.
8. **Report**: detail page -> "Report incorrect info" -> admin queue.

## 7. Milestones

| Phase | Deliverable | Exit test |
|---|---|---|
| 0 | `.kiro` specs, steering, hooks, this plan | Reviewed |
| 1 Foundation | App compiles; auth (register/login/logout/reset), middleware, RBAC helpers, profile + progressive onboarding, design system, remove draft defects | A user registers, logs in, completes profile for any country |
| 2 Discovery | Zod-validated search + all required filters (country, citizenship, education, discipline, funding, deadline, age, experience, remote), detail pages, import pipeline, verified-source seed pass | Filters return correct results; verification status always shown |
| 3 Intelligence | Eligibility + matching engines with property tests, explanations, assistant with grounded prompt and safe rendering | Invariants pass; match UI shows 3 groups |
| 4 Applications | Save, tracker, statuses, checklist, deadlines, Radar dashboard | All dashboard numbers trace to queries |
| 5 Admin | Role-gated admin: CRUD, verify, expire, reports, duplicates, quality view, roles | Non-admin gets 403 on every admin route |
| 6 Polish | Accessibility and responsive pass, security review, perf, deploy, docs, demo | Definition of done checklist |

Scope cuts if time is short (in order): document upload, currency conversion UI (keep interface), organization accounts, i18n beyond English, email delivery (log token in dev).

## 8. Open items needing a decision
1. Verified-source pass over the 15 seed records (fetch each official page, record the source and date).
2. Production database and host (Postgres on Neon/Railway, deploy on Vercel or similar).
3. Email provider for password reset.

## 9. Status at end of Phase 6 (2026-12-02)

| Phase | State |
|---|---|
| 1 Foundation | Done |
| 2 Discovery | Done. 15 seed records checked against sources: 10 awaiting review, 5 not verified |
| 3 Intelligence | Done. Assistant tested with injected fakes and the fallback; never run with a real model key |
| 4 Applications | Done |
| 5 Admin | Done, including submissions, reports, duplicates, roles, audit log |
| 6 Polish | Done except deployment and CI runs, which need the GitHub repo and a host |

Definition of done (section 20 of the brief): each of the 12 user steps and the admin add/edit/verify flow is covered by a passing end-to-end test.

Deviations from this plan, all recorded in the specs:
- Category rule: the neutral score (nothing to compare) never gives STRONG_MATCH.
- Country model gained `excludedCitizenship` and `countryMatch` (residence OR citizenship) from real records.
- `applicationCycle` added for programmes closed between rounds.
- `previousSeenAt` added so "new since last visit" survives page reloads.

Open:
- Push to GitHub and run CI (blocked: the GitHub account is not connected to this Kiro session).
- Choose a host and deploy (docs/DEPLOYMENT.md).
- Before public launch: configure an email provider (docs/DEPLOYMENT.md).
- Verify the seed records as an admin (29 after the December listings passes: 24 PENDING, 5 UNVERIFIED), and add more records.

## 10. Phase 7: launch readiness (spec 13)

Done: database-backed rate limiting, a `Mailer` interface (Resend, dev outbox), TOTP two-factor sign-in with recovery codes, required for admins. Remaining open items are the decisions in section 9: hosting, email provider account, and verifying the seed records.
