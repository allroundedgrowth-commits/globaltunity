# Deployment

The app is one Next.js server plus a database. Development uses SQLite; production should use PostgreSQL.

## PostgreSQL

The Prisma schema is portable as written: enum-like fields are strings and list fields are JSON text, both valid on PostgreSQL. A generated copy with the PostgreSQL provider is produced by:

```bash
npm run db:postgres-schema          # writes prisma/postgres/schema.prisma
npx prisma db push --schema prisma/postgres/schema.prisma
npx prisma generate --schema prisma/postgres/schema.prisma
npm run db:seed                     # with SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD set
```

**Tested:** on 2026-12-02 this was run against a local PostgreSQL 19 server. The schema applied; the seed imported all 15 records through the importer; a re-import reported 15 unchanged; case-insensitive search, country filtering, expiry and audit logging all worked. CI repeats the schema and seed steps against PostgreSQL 16 on every pull request (`.github/workflows/ci.yml`), but CI has not run yet because the repository has not been pushed.

Later optimisation, not required: convert list columns to `String[]` with GIN indexes and move the country, citizenship and discipline filters from memory into SQL. Only `src/lib/db` and `src/lib/search/filter.ts` would change.

## Environment

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | `postgresql://…` in production |
| `AUTH_SECRET` | yes | 32+ characters: `openssl rand -base64 32` |
| `NEXT_PUBLIC_APP_URL` | yes | `https://` in production |
| `RESEND_API_KEY`, `EMAIL_FROM` | for password reset | Resend API key and a verified sender address, e.g. `Globetunity <no-reply@your-domain>`. Set both or neither. |
| `EMAIL_OUTBOX` | never | Test only; refused unless the app URL is localhost |
| `TRUST_PROXY` | recommended | `true` only behind a proxy that overwrites `X-Forwarded-For` (Vercel, a load balancer you control) |
| `OPENAI_API_KEY`, `AI_MODEL` | no | Without a key the assistant answers from stored data only |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | for first seed | Production seed refuses to run without them |
| `RATE_LIMIT_SCALE` | never | Test only; refused unless the app URL is localhost |

The app validates these at first use and stops with a list of what is wrong.

## Steps (any Node host with managed PostgreSQL, e.g. Vercel + Neon, Railway, Render)

1. Create the database and set the environment variables above.
2. Build: `npm ci && npm run db:postgres-schema && npx prisma generate --schema prisma/postgres/schema.prisma && npx next build`.
3. Apply the schema and seed once (step block above).
4. Start: `npx next start`.
5. Check `GET /api/health` returns `{"status":"ok","db":"ok"}`.
6. Sign in as the seeded admin. You are sent to **Sign-in security** to turn on two-factor sign-in, then asked to sign in again. Admin pages are unavailable until you do.
7. Schedule `npm run expire` daily (cron or the host's scheduler). Public pages already hide past deadlines by date; this keeps stored status in step.

## Before public launch

Configure the email provider. Remaining limits are listed in `docs/SECURITY_REVIEW.md`.

## Not done

No hosting provider has been chosen and nothing has been deployed.
