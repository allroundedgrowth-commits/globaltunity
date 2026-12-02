# Design: User Profiles and Onboarding

- Country data: replace the hand-typed list with the `i18n-iso-countries` package (ISO 3166-1 alpha-2, localisable names) plus a small region map. Keep `lib/utils/countries.ts` as the adapter so the rest of the app is unchanged.
- `profileSchema` (Zod) is the single source of truth for validation; per-step schemas are `pick`s of it.
- `lib/services/profile.ts`: `getProfile`, `saveStep(userId, step, data)`, `completeness(profile)` (computed fraction used by UI hints, not by matching).
- GPA: store the value and `gpaScale` (e.g. 4.0, 5.0, 10, 100) so different grading systems are not compared blindly. Matching compares only when scales match, otherwise `UNKNOWN`.
- Pages: `/onboarding/[step]` (server component shell, client form), `/profile` (tabbed edit).
- Account deletion: `DELETE` server action, re-authenticates with password, cascades via Prisma relations.
