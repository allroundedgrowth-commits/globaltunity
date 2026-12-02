# Requirements: Product Architecture

## Introduction
Foundation for all features: project structure, layering, configuration, error handling, logging, i18n and entitlement hooks.

## Requirements

### R1 Layered structure
**User story:** As a developer, I want business logic separated from presentation so rules can be tested and reused.
1. WHEN code under `src/lib/eligibility` or `src/lib/matching` is imported THEN it SHALL NOT import Prisma, Next.js, React or network modules.
2. WHEN a route handler or server action runs THEN it SHALL delegate business rules to `src/lib/services`.
3. Only `src/lib/db` SHALL import `@prisma/client`.

### R2 Configuration and secrets
1. WHEN the app starts THEN required environment variables SHALL be validated by a Zod schema and startup SHALL fail with a clear message if missing.
2. Secrets SHALL NOT appear in client bundles or the repository.

### R3 Error handling and logging
1. Services SHALL return typed errors; API routes SHALL map them to HTTP status codes.
2. Logs SHALL NOT contain passwords, tokens, or full profiles.

### R4 Globalization readiness
1. User-facing strings SHALL come from a message catalogue keyed by locale; `en` is the initial locale.
2. Dates SHALL be stored in UTC and rendered in the viewer's time zone.
3. Amounts SHALL be stored with an ISO 4217 currency code; conversion SHALL go through a `CurrencyRateProvider` interface.

### R5 Plan entitlements
1. Feature gating SHALL go through one `entitlements` module mapping plan (`FREE|PRO|ORG`) to feature flags.
2. No payment integration is in scope.
