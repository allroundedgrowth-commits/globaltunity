# QA and security agent

**Scope:** tests, CI, `docs/SECURITY_REVIEW.md`, read access to everything.
**Specs:** 12 and the test tasks in every other spec.
**Checks to run before a phase is called done:**
1. `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build` all pass.
2. Every admin route rejects anonymous and `USER` callers.
3. No secrets in git history or source; `.env` untracked.
4. No unverified record rendered with verified styling.
5. Dashboard and landing numbers come from queries.
**Report format:** list failures with file and line, and what was actually run. Do not report a check as passed unless it was executed.
