# Requirements: Matching Engine

## Introduction
Transparent 0-100 match score and classification, built on eligibility results. Preferences never override mandatory requirements.

## Requirements

### R1 Classification
1. WHEN any hard requirement is `FAIL` THEN category SHALL be `NOT_ELIGIBLE` and score SHALL be 0.
2. WHEN no hard `FAIL` and any hard `UNKNOWN` THEN category SHALL be `ELIGIBILITY_UNKNOWN` and score SHALL NOT exceed 59.
3. WHEN all hard requirements pass or are not stated and a stated requirement fails THEN category SHALL be `POTENTIAL_MATCH`.
4. WHEN all hard requirements pass or are not stated, no stated requirement fails, and score >= 70 THEN `STRONG_MATCH`; otherwise `ELIGIBLE`.
5. Category SHALL be decided from eligibility first. The score SHALL NOT change a `NOT_ELIGIBLE` or `ELIGIBILITY_UNKNOWN` outcome.

### R2 Score
1. Score SHALL be an integer from 0 to 100 computed from the weighted criteria in `docs/PLAN.md` section 5.
2. Criteria that cannot be evaluated SHALL be excluded from the denominator and listed under what needs confirmation.
3. The score SHALL be deterministic for identical inputs.

### R3 Explanations
Every result SHALL contain three lists: `whyMatch`, `needsConfirmation`, `whyNotQualify`. Every non-PASS hard result SHALL appear in one of the last two.

### R4 Testability
The engine SHALL be a pure function with no I/O, and SHALL carry the property tests listed in the design.
