# Tasks: Matching Engine

- [ ] 1. Replace the draft `engine.ts` with the design above, built on `evaluateEligibility`. _R1, R2_
- [ ] 2. Implement preference scoring with renormalised weights. _R2_
- [ ] 3. Implement explanation builder (three lists, stable ordering). _R3_
- [ ] 4. Implement `recommendable()` and sort helper (category rank, then score, then deadline). _R1_
- [ ] 5. Example-based tests for each category and for typical profiles from different regions. _R1-R3_
- [ ] 6. Property tests 1-9 with fast-check. _R4_
- [ ] 7. Wire into opportunity list, detail page and dashboard through a service. _R1_
- [ ] 8. Add a Kiro hook that runs the engine tests when `src/lib/{eligibility,matching}/**` changes.
