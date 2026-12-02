# Tasks: Eligibility Engine

- [x] 1. Define input/output types in `src/lib/eligibility/types.ts`. _R1_
- [x] 2. Implement availability, excluded, residence, citizenship evaluators. _R2.1-2.4_ — partial: country evaluator (residence, citizenship, exclusions, ANY_LISTED) done with property tests
- [x] 3. Implement education ordering with off-scale handling. _R2.5_
- [x] 4. Implement age at reference date. _R2.6_
- [x] 5. Implement GPA, experience, skills, field evaluators with token matching. _R3_
- [x] 6. Unit tests: one per rule and per UNKNOWN path, including `null` vs `["ALL"]`. _R1-R4_
- [x] 7. Property tests (fast-check): excluded beats ALL; missing data never PASS; deterministic for fixed `now`. _R1, R2, R5_ — partial: country properties done
- [x] 8. Mapper from Prisma rows to engine inputs in `lib/services`. _R5_
