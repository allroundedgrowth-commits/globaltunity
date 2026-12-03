#!/usr/bin/env bash
# Vercel build: PostgreSQL schema -> client -> migrations -> seed -> Next.js build.
set -euo pipefail
cd "$(dirname "$0")/.."

. scripts/db-direct-url.sh
npx tsx scripts/check-env.ts

npm run db:postgres-schema
npx prisma generate --schema prisma/postgres/schema.prisma
npx tsx scripts/check-db.ts
npx prisma migrate deploy --schema prisma/postgres/schema.prisma
NODE_ENV=production npx tsx prisma/seed.ts
npx next build
