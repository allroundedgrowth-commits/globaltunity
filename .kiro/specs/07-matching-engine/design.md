# Design: Matching Engine

```ts
function calculateMatch(opp, profile, now: Date): MatchResult
```
Steps: `evaluateEligibility` -> classify gates -> compute preference score -> clamp by category -> build explanations.

Weights: field 25, skills 20, experience 15, GPA 10, categories 10, funding 10, location/format 10. When all hard requirements pass the score is `40 + round(60 * alignment)` where `alignment` is the weighted mean over evaluable criteria (0 to 1). If nothing is evaluable, alignment is 0.5 and the explanation says so.

Caps: `NOT_ELIGIBLE` -> 0; `ELIGIBILITY_UNKNOWN` -> `min(score, 59)`.

Recommendations (`recommendable(result, opp, now)`): excludes `NOT_ELIGIBLE`, expired and archived records. Used by the dashboard and Radar.

## Property tests (fast-check)
1. Any hard FAIL -> `NOT_ELIGIBLE` and score 0.
2. Any hard UNKNOWN (and no FAIL) -> never `ELIGIBLE`/`STRONG_MATCH`; score <= 59.
3. Score is an integer in [0, 100].
4. Same inputs produce same output.
5. Excluded country always FAILs, including with `ALL`.
6. Blanking a profile field never moves a verdict toward PASS.
7. Adding an aligned preference never lowers the score.
8. Past closing date -> `NOT_ELIGIBLE`.
9. Every non-PASS hard result appears in `needsConfirmation` or `whyNotQualify`.

Arbitraries live in `src/lib/matching/__tests__/arbitraries.ts`.
