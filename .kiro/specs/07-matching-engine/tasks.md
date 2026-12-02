# Tasks: Matching Engine

- [x] 1. Replace the draft `engine.ts` with the design above, built on `evaluateEligibility`. _R1, R2_
- [x] 2. Implement preference scoring with renormalised weights. _R2_
- [x] 3. Implement explanation builder (three lists, stable ordering). _R3_
- [x] 4. Implement `recommendable()` and sort helper (category rank, then score, then deadline). _R1_
- [x] 5. Example-based tests for each category and for typical profiles from different regions. _R1-R3_
- [x] 6. Property tests 1-9 with fast-check. _R4_
- [x] 7. Wire into opportunity list, detail page and dashboard through a service. _R1_
- [x] 8. Add a Kiro hook that runs the engine tests when `src/lib/{eligibility,matching}/**` changes. — command verified by hand (47 engine tests pass; seed guard blocks a planted VERIFIED); not yet triggered by a live Kiro session
