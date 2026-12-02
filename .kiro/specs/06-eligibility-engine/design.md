# Design: Eligibility Engine

```ts
type Verdict = 'PASS' | 'FAIL' | 'UNKNOWN' | 'NOT_STATED'
type Tier = 'HARD' | 'STATED'
interface RequirementResult {
  id: 'availability'|'excluded'|'residence'|'citizenship'|'education'|'age'|'gpa'|'experience'|'skills'|'field'
  tier: Tier
  verdict: Verdict
  code: string        // e.g. COUNTRY_NOT_LISTED, PROFILE_COUNTRY_MISSING
  message: string
}
function evaluateEligibility(opp: EligibilityOpportunity, profile: EligibilityProfile, now: Date): RequirementResult[]
```

- Input types are plain data (`EligibilityOpportunity`, `EligibilityProfile`) defined in the module, mapped from DB rows by `lib/services`.
- Country codes normalised to uppercase ISO 3166-1 alpha-2 before comparison. Comparison by code, not by name.
- Education scale lives in one constant; `PROFESSIONAL` and `OTHER` are off-scale.
- Age at reference date: `ageAt(dob, closingDate ?? now)`.
- Skills and fields use normalised token matching (lowercase, trimmed, exact or whole-word match), not substring `includes`, to avoid false matches such as "art" in "smart".
- The module exports a small `HARD_IDS` list for the matching engine.
