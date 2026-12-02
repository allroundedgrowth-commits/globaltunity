# Tasks: Product Architecture

- [x] 1. Get the existing draft compiling (`tsc --noEmit`, `next build`); fix type errors. _R1_
- [ ] 2. Add `src/lib/env.ts` with Zod validation; use it everywhere instead of `process.env`. _R2_
- [ ] 3. Add `errors.ts` and `logger.ts` with redaction. _R3_ — partial: errors.ts done, logger not
- [ ] 4. Add ESLint `no-restricted-imports` rules for the pure modules and Prisma. _R1_
- [ ] 5. Add i18n catalogue (`en`) and `formatDateTime`, `formatMoney` helpers using `Intl`. _R4_
- [ ] 6. Add `CurrencyRateProvider` interface and `NullProvider`. _R4_
- [ ] 7. Add `entitlements` module with plan map and unit tests. _R5_
- [ ] 8. Add `User.plan`, profile `timeZone`, `locale`, `displayCurrency` to schema. _R4, R5_ — partial: plan, timeZone, displayCurrency added; locale not
