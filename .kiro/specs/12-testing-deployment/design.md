# Design: Testing and Deployment

- Unit/property: Vitest + fast-check, colocated `__tests__`.
- Integration: Vitest with a per-run SQLite file (`DATABASE_URL=file:./test.db`), `prisma db push` in setup, truncate between tests.
- E2E: Playwright against `next start` with a seeded test database.
- CI: GitHub Actions workflow: install, `prisma generate`, typecheck, lint, test, build. E2E on main.
- Postgres: add a second schema file or switch provider via a documented script; convert JSON string columns to `Json`/arrays and enum strings to enums. A migration test loads the seed into Postgres in CI (service container).
- Deploy target: a Node host with managed Postgres (for example Vercel + Neon, or Railway). Choice pending (PLAN section 8).
- Secrets via host environment settings. `.env.example` is kept current by a hook.
