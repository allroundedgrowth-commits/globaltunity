# Design: Product Architecture

See `docs/PLAN.md` sections 2 and 3 and `.kiro/steering/technical-architecture.md`.

- Layering and folders as in PLAN section 2.
- `src/lib/env.ts`: Zod schema over `process.env`, exported typed `env`. Client-visible variables use the `NEXT_PUBLIC_` prefix only.
- `src/lib/errors.ts`: `AppError(code, message, status)`; codes: `VALIDATION`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`.
- `src/lib/logger.ts`: JSON logger with a redaction list (`password`, `token`, `authorization`).
- `src/lib/i18n`: `t(key, locale)`; catalogue in `messages/en.json`; formatting helpers wrap `Intl`.
- `src/lib/money`: `CurrencyRateProvider { getRate(from, to, at) }`; default `NullProvider` returns `null`, UI then shows the original currency only.
- `src/lib/entitlements`: `can(user.plan, 'advancedMatching')`.
- Lint rule (ESLint `no-restricted-imports`) enforces R1.
