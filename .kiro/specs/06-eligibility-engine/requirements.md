# Requirements: Eligibility Engine

## Introduction
Pure, deterministic evaluation of each stated opportunity requirement against a user profile.

## Requirements

### R1 Result model
1. Each evaluated requirement SHALL return one of `PASS`, `FAIL`, `UNKNOWN`, `NOT_STATED` with a reason code and message.
2. Missing profile data for a stated requirement SHALL return `UNKNOWN`, never `PASS`.
3. A requirement the opportunity does not state SHALL return `NOT_STATED`.

### R2 Hard requirements
1. WHEN the closing date is before `now` THEN availability SHALL be `FAIL`.
2. WHEN the user's residence is in `excludedCountries`, or their citizenship is in `excludedCitizenship`, THEN the result SHALL be `FAIL`, even if eligible countries contains `ALL`. (Changed in Phase 2: one combined list wrongly excluded e.g. non-UK citizens living in the UK from Gates Cambridge.)
2a. WHEN an exclusion list exists and the matching profile fact is missing THEN the result SHALL NOT be `PASS` (found by property test).
2b. WHEN `countryMatch` is `ANY_LISTED` THEN either a listed residence or a listed citizenship SHALL be enough (e.g. Leaders Africa).
3. WHEN `eligibleCountries` is `null` THEN country eligibility SHALL be `UNKNOWN`. WHEN it contains `ALL` THEN `PASS`.
4. Citizenship SHALL be evaluated only when the opportunity states a citizenship list.
5. Education level SHALL be compared on the ordered scale SECONDARY < UNDERGRADUATE < POSTGRADUATE < PHD < POSTDOC. WHEN a bound exists and the user's level is PROFESSIONAL, OTHER or missing THEN `UNKNOWN`.
6. Age SHALL be computed from date of birth at the closing date; missing date of birth SHALL be `UNKNOWN`.

### R3 Stated requirements
GPA, minimum experience, required skills and required fields SHALL be evaluated and reported but SHALL NOT alone produce a hard disqualification.

### R4 Free text
`otherRequirements` text SHALL be displayed but never parsed into a pass or fail.

### R5 Purity
The module SHALL accept `now` as an argument and SHALL NOT perform I/O.
