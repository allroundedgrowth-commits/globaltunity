# Requirements: Iterative improvements

These improvements make the project easier for the Globetunity team to operate and easier for users to understand.

## R1 Bulk curation
Admins can select visible listings and archive up to 50 in one action. The service validates every id, requires admin plus MFA, preserves saved/application records, audits each changed listing, and reports skipped rows. Permanent deletion remains single-record only.

## R2 Profile prompts
A completed onboarding flow still shows a prompt when useful matching facts are missing. The prompt names the highest-impact missing field and links to the relevant profile step without exposing profile values.

## R3 Search protection
Search requests use the shared database rate limiter. Empty-search analytics remain anonymous, reject email-like terms and long numeric strings, and are pruned after 90 days.

## R4 Translated surfaces
The message catalogue includes keys for dashboard, applications, browse, and onboarding. The pages use those keys and locale drafts include the same keys, with English fallback preserved.

## R5 Freshness
Admin listing rows expose a derived freshness score and explainable label based on source-read age, verification age and link health. The score is not persisted and never changes eligibility or verification.
