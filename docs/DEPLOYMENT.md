# Deployment

The app is one Next.js server plus a database. Development uses SQLite; production should use PostgreSQL.

## PostgreSQL

The Prisma schema is portable as written: enum-like fields are strings and list fields are JSON text, both valid on PostgreSQL. A generated copy with the PostgreSQL provider is produced by:

```bash
npm run db:postgres-schema          # writes prisma/postgres/schema.prisma
npm run db:migrate:deploy           # applies prisma/postgres/migrations
npx prisma generate --schema prisma/postgres/schema.prisma
npm run db:seed                     # with SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD set
```

**Tested:** on 2026-12-02 this was run against a local PostgreSQL 19 server. The schema applied; the seed imported all 15 records through the importer; a re-import reported 15 unchanged; case-insensitive search, country filtering, expiry and audit logging all worked. CI repeats the schema and seed steps against PostgreSQL 16 on every pull request (`.github/workflows/ci.yml`); first green run on PR #1.

Later optimisation, not required: convert list columns to `String[]` with GIN indexes and move the country, citizenship and discipline filters from memory into SQL. Only `src/lib/db` and `src/lib/search/filter.ts` would change.

## Environment

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | `postgresql://…` in production (pooled URL on Neon) |
| `DATABASE_URL_UNPOOLED` | optional | Direct connection, used for migrations. If unset, the Vercel build uses `POSTGRES_URL_NON_POOLING`, then `DATABASE_URL` with Neon's `-pooler` host suffix removed (`scripts/db-direct-url.sh`). The build log says which it used. |
| `CRON_SECRET` | on Vercel | protects the daily `/api/cron/expire` job |
| `AUTH_SECRET` | yes | 32+ characters: `openssl rand -base64 32` |
| `NEXT_PUBLIC_APP_URL` | yes | `https://` in production |
| `RESEND_API_KEY`, `EMAIL_FROM` | for password reset | Resend API key and a verified sender address, e.g. `Globetunity <no-reply@your-domain>`. Set both or neither. |
| `EMAIL_OUTBOX` | never | Test only; refused unless the app URL is localhost |
| `TRUST_PROXY` | recommended off Vercel | `true` only behind a proxy that overwrites `X-Forwarded-For`; defaults to true on Vercel |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | no | Turns on "Continue with Google". Create an OAuth client (Web application) in Google Cloud Console → APIs & Services → Credentials. Authorised redirect URI: `https://<your-domain>/api/auth/callback/google`. Set both or neither. |
| `PAYSTACK_SECRET_KEY`, `PAYSTACK_PLAN_CODE` | no | Turns on applicant Pro payments. See "Pro payments (Paystack)" below. Set both or neither. |
| `PAYSTACK_CAMPAIGN_AMOUNT_MINOR`, `PAYSTACK_CAMPAIGN_CURRENCY` | no | Turns on paid funder application campaigns. Requires `PAYSTACK_SECRET_KEY`; amount is in minor units (KES 5,000 = `500000`). |
| Vercel Blob (private store) | no | Turns on document uploads. Vercel → Storage → Create → Blob → access **Private**, connect it to the project. Vercel adds `BLOB_STORE_ID` (or set `BLOB_READ_WRITE_TOKEN`). Without it, the upload panel says uploads are not set up. |
| `OPENAI_API_KEY`, `AI_MODEL` | no | Without a key the assistant answers from stored data only |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | for first seed | Production seed refuses to run without them. Used only when the account does not exist yet |
| `SEED_ADMIN_RESET` | once, if locked out | `true` makes the next deploy reset the admin's password to `SEED_ADMIN_PASSWORD`. Remove it afterwards. See "Admin cannot sign in" |
| `LINK_CHECKS` | never | `off` stops the daily job from checking listing links; used only by the test server |
| `RATE_LIMIT_SCALE` | never | Test only; refused unless the app URL is localhost |

The Vercel build checks these first (`scripts/check-env.ts`) and fails with the names of any invalid variables, never their values. `/api/health` also reports `"config": "invalid"` if the running app's settings fail validation.

## Vercel (chosen host)

The repo is set up for Vercel: `npm run vercel-build` (which Vercel runs automatically) creates or updates the database tables, loads the listings from `data/opportunities/curated.json`, creates the admin account if it does not exist, and builds the app. `vercel.json` schedules the daily expiry job. Rehearsed on 2026-12-02 against PostgreSQL with Vercel's variables set: first and repeat deploys both worked, no development accounts were created, and no listing was marked verified. Repeated with migrations on 2026-12-02: the migration applied to an empty database, the seed loaded 26 listings (21 PENDING, 5 UNVERIFIED), and a second deploy changed nothing.

1. **Import the project.** In Vercel: Add New → Project → import `allroundedgrowth-commits/globaltunity`. Production branch: `main`. Framework: Next.js. Leave the build command empty so `vercel-build` is used.
2. **Add a database.** Project → Storage → Create → Neon (Postgres). Connect it to the project for all environments. This sets `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.
3. **Add environment variables** (Project → Settings → Environment Variables, Production):

   | Name | Value |
   |---|---|
   | `AUTH_SECRET` | 32+ random characters, e.g. from `openssl rand -base64 32` or https://generate-secret.vercel.app/32 |
   | `SEED_ADMIN_EMAIL` | the email you will sign in with as admin |
   | `SEED_ADMIN_PASSWORD` | 12+ characters. Used only to create the account; changing it later has no effect unless `SEED_ADMIN_RESET` is set |
   | `RESEND_API_KEY` | your Resend API key |
   | `EMAIL_FROM` | `Globetunity <onboarding@resend.dev>` until you verify a domain (see below) |
   | `EMAIL_REPLY_TO` | optional, e.g. your Gmail address |
   | `CRON_SECRET` | 16+ random characters |

   Not needed on Vercel: `NEXT_PUBLIC_APP_URL` (defaults to the Vercel production domain; set it when you add a custom domain), `TRUST_PROXY` (defaults to true on Vercel), `AUTH_TRUST_HOST` (Auth.js detects Vercel).
4. **Deploy.** Then open `https://<your-project>.vercel.app/api/health`; it should return `{"status":"ok","db":"ok"}`.
5. **Sign in as admin** with `SEED_ADMIN_EMAIL`. You will be sent to Sign-in security to turn on two-factor sign-in, then asked to sign in again.

### Admin cannot sign in
"Invalid email or password" for the admin usually means one of these. Check the build log (Vercel → Deployments → the deployment → Build Logs) for the line starting `Globetunity Admin`:

- `- skipped Globetunity Admin`: `SEED_ADMIN_EMAIL` or `SEED_ADMIN_PASSWORD` was not set for **Production** when the build ran. Set both and redeploy.
- `ℹ Globetunity Admin: … already exists`: the account was created earlier (by an older seed, or by signing up normally with that email). The seed never changes an existing account, so a new `SEED_ADMIN_PASSWORD` is ignored. To reset it once: set `SEED_ADMIN_RESET` = `true` (Production), redeploy, look for `🔁 Globetunity Admin: … password reset`, sign in with `SEED_ADMIN_PASSWORD`, then **delete `SEED_ADMIN_RESET`** and redeploy. The reset also gives the account the SUPER_ADMIN role, signs out its other sessions, keeps any two-factor set-up, and writes an `ADMIN_RESET_BY_SEED` audit entry.

The seed stores the email trimmed and in lower case, the same way the sign-in form sends it. If sign-in still fails for every account, open Vercel → Logs and look for lines starting `[login]`; those are server errors (for example the database), not wrong passwords.

### Email sender
Resend only sends from domains you own and have verified. A Gmail address cannot be used as the sender. Until you verify a domain, `onboarding@resend.dev` works **only for emails to the address your Resend account is registered with**; password-reset emails to anyone else are refused by Resend (the app logs the error and shows the user the usual reply). To send to all users: add a domain in Resend → Domains, add the DNS records it shows, then set `EMAIL_FROM` to e.g. `Globetunity <no-reply@yourdomain.com>` and redeploy.

### Only `main` deploys
`vercel.json` turns off Vercel builds for every branch except `main` (`git.deploymentEnabled`). Branch builds would need their own secrets and, if they shared the production database settings, would apply a branch's database changes to the live database before review. Pull requests are tested by GitHub Actions instead.

### Database changes on deploy
Deploys run `prisma migrate deploy`, which applies the SQL files in `prisma/postgres/migrations` that the database has not seen yet, in order. It never generates or drops anything on its own. The first migration, `20261202000000_init`, creates every table.

To change the schema:
1. Edit `prisma/schema.prisma`, then run `npm run db:postgres-schema`.
2. Against a local or throwaway PostgreSQL database: `npx prisma migrate dev --schema prisma/postgres/schema.prisma --create-only --name <change>`.
3. Read the generated SQL (watch for dropped columns), commit it with the schema, and open a PR.

CI applies all migrations to an empty PostgreSQL 16 database and fails if the result differs from the schema (`prisma migrate diff --exit-code`), so a schema change without its migration cannot be merged.

**If the database was created before migrations existed** (with `prisma db push`), `migrate deploy` stops with error P3005. Mark the first migration as already applied, once: `DATABASE_URL_UNPOOLED=<direct url> npx prisma migrate resolve --applied 20261202000000_init --schema prisma/postgres/schema.prisma`. Tested on 2026-12-02: after that, deploys report "No pending migrations".

## Steps (any Node host with managed PostgreSQL, e.g. Vercel + Neon, Railway, Render)

1. Create the database and set the environment variables above.
2. Build: `npm ci && npm run db:postgres-schema && npx prisma generate --schema prisma/postgres/schema.prisma && npx next build`.
3. Apply migrations and seed (step block above). Run `npm run db:migrate:deploy` again on every release.
4. Start: `npx next start`.
5. Check `GET /api/health` returns `{"status":"ok","db":"ok"}`.
6. Sign in as the seeded admin. You are sent to **Sign-in security** to turn on two-factor sign-in, then asked to sign in again. Admin pages are unavailable until you do.
7. Schedule `npm run expire` daily (cron or the host's scheduler). Public pages already hide past deadlines by date; this keeps stored status in step.

## Before public launch

Configure the email provider. Remaining limits are listed in `docs/SECURITY_REVIEW.md`.

## Not done

Not deployed yet: the steps above need your Vercel account.

## Pro payments (Paystack)

Stripe does not accept Kenyan businesses; Paystack does, and Kenyan businesses can be paid out in US dollars (Paystack support article "Can I accept payments in US Dollars"). Recurring payments are by card only: Paystack does not support M-PESA for subscriptions.

1. Create a Paystack account at paystack.com and complete business verification. To charge in US dollars, ask Paystack to enable USD for your business; otherwise use KES.
2. Paystack Dashboard → Plans → Create plan: name "Globetunity Pro", amount 5, currency USD (or the KES equivalent), interval Monthly. Copy the plan code (`PLN_…`).
3. Paystack Dashboard → Settings → API Keys & Webhooks: copy the secret key (`sk_live_…`, or `sk_test_…` to try it first), and set the webhook URL to `https://<your-domain>/api/webhooks/paystack`.
4. In Vercel set `PAYSTACK_SECRET_KEY` and `PAYSTACK_PLAN_CODE`, then redeploy.

The price shown on `/pricing` is read from the Paystack plan, so change it in Paystack, not in code. Pro limits are in `src/lib/entitlements.ts`.

## Funder application campaigns

Opportunity submission, publication, applicant access and organic ranking remain free. A verified organisation may pay a one-time fee for application intake, custom questions, deterministic eligibility summaries, owner decisions and CSV export. The fee never changes listing verification, featuring, search ranking or matching.

Set these for Production and redeploy:

| Variable | Example | Meaning |
|---|---|---|
| `PAYSTACK_CAMPAIGN_AMOUNT_MINOR` | `500000` | KES 5,000 in Paystack minor units |
| `PAYSTACK_CAMPAIGN_CURRENCY` | `KES` | `KES` or `USD` |

The existing `PAYSTACK_SECRET_KEY` is shared. Campaigns are one-time transactions, so they do not need another Paystack plan code. A reasonable launch test is KES 5,000 per campaign; change it after talking to funders. `/api/health` reports `campaignBilling: "ok"` when the fee is configured.

Only the verified organisation owner sees applications. Applicants consent before submission, may withdraw and erase answers, and answers are purged 180 days after closing. The first release does not collect applicant files. See `.kiro/specs/17-funder-campaigns/`.

### Pro shows "Coming soon"

Open `/api/health` and read the `billing` field:

| `billing` | Meaning | Fix |
|---|---|---|
| `off` | This deployment cannot see both variables | Set both for **Production** (not only Preview), then **redeploy**: variable changes apply only to new deployments |
| `key_rejected` | Paystack refused the secret key | Copy the **secret** key (`sk_test_…`/`sk_live_…`) again; the public key (`pk_…`) does not work |
| `plan_not_found` | No plan with that code for this key | Use the plan code (`PLN_…`), not a payment page link, and create the plan in the same mode as the key (test plan with `sk_test_`, live plan with `sk_live_`) |
| `unreachable` | Paystack did not answer | Try again later; the reason is in Vercel → Logs (`could not load the Paystack plan`) |
| `ok` | Pro is on sale | |

The build also refuses a secret key that does not start with `sk_test_`/`sk_live_` and a plan code that does not start with `PLN_`, and says which variable is wrong.

## Cookies, Europe and PWA

The app shows a cookie-choice banner for essential or all cookies. It uses authentication and language-preference cookies only; there are no advertising or analytics cookies. The PWA manifest is `/manifest.webmanifest` and the service worker is `/sw.js`. The worker caches only public shell pages and does not cache admin, account, application, dashboard or API responses.

Europe is represented by separate country utilities in `src/lib/utils/europe.ts`: geographic Europe, EU member states and EEA members are distinct. Listing eligibility still uses the countries stated by each programme; the utilities do not silently make a programme Europe-eligible.

## Monetization decision

Globetunity does **not** charge applicants or organisations to submit opportunities. Discovery, eligibility checks, matching and free listing submissions remain available without payment.

The optional applicant Pro plan uses Paystack because it supports Kenyan businesses, KES, international cards and USD settlement. Paystack's M-Pesa channel does not support recurring subscriptions, so Pro subscriptions are card-based; a future one-off M-Pesa pass can be added separately.

Paddle is a possible later Merchant-of-Record alternative for global SaaS tax handling, but it would require a new checkout/webhook integration and account approval. Lemon Squeezy is not a good new integration target because current public information indicates its new-account availability and processing status are changing. PayPal's Kenya receiving capabilities are limited and should not replace Paystack without written confirmation from PayPal for this business account.
