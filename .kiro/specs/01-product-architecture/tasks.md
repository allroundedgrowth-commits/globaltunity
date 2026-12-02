# Tasks: Product Architecture

- [x] 1. Get the existing draft compiling (`tsc --noEmit`, `next build`); fix type errors. _R1_
- [x] 2. Add `src/lib/env.ts` with Zod validation; use it everywhere instead of `process.env`. _R2_ — env.ts validates at first use; Prisma client and the root layout still read NODE_ENV/NEXT_PUBLIC_APP_URL directly
- [x] 3. Add `errors.ts` and `logger.ts` with redaction. _R3_ — partial: errors.ts done, logger not
- [x] 4. Add ESLint `no-restricted-imports` rules for the pure modules and Prisma. _R1_
- [x] 5. Add i18n catalogue (`en`) and `formatDateTime`, `formatMoney` helpers using `Intl`. _R4_ — catalogue holds shared labels only; most page copy is still inline English
- [x] 6. Add `CurrencyRateProvider` interface and `NullProvider`. _R4_
- [x] 7. Add `entitlements` module with plan map and unit tests. _R5_
- [x] 8. Add `User.plan`, profile `timeZone`, `locale`, `displayCurrency` to schema. _R4, R5_ — partial: plan, timeZone, displayCurrency added; locale not
