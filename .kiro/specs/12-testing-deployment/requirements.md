# Requirements: Testing and Deployment

### R1 Test coverage
1. Eligibility and matching SHALL have unit and property-based tests.
2. Services SHALL have integration tests against a temporary SQLite database.
3. Critical flows SHALL have end-to-end tests: register, onboarding, browse and filter, view match, save, track application, admin add and verify, non-admin blocked.

### R2 Quality gates
`npm run typecheck`, `lint`, `test` and `build` SHALL pass before merge. CI SHALL run them on every pull request.

### R3 Security review
Before release, verify: no secrets in the repository, RBAC on all admin routes, input validation on all mutations, safe rendering, rate limits, and no seed admin credentials in production.

### R4 Deployment
1. The app SHALL deploy with environment variables only; the database SHALL be PostgreSQL in production.
2. A migration path from SQLite schema to PostgreSQL SHALL be documented and tested.
3. Health endpoint `/api/health` SHALL report app and database status.

### R5 Performance and accessibility
Key pages SHALL meet Lighthouse accessibility >= 90 and render list and detail pages within a reasonable server time at the seed data size. Layout SHALL work at 360px, tablet and desktop widths.

### R6 Documentation
README, architecture overview, data policy, and a `docs/KIRO_USAGE.md` describing actual use of specs, steering, hooks and agents.
