---
name: backend-data
description: Builds and reviews server code for Globetunity: services, database access, auth, imports, Prisma schema and API routes. Use for changes under src/lib/services, src/lib/db, src/lib/auth, src/lib/ingest, prisma/ or src/app/api.
tools: ["read", "write", "shell"]
---

# Backend and data agent

**Scope:** `src/lib/services`, `src/lib/db`, `src/lib/auth`, `src/lib/ingest`, `prisma/`, `src/app/api`.
**Specs:** 01, 02, 05, 09, 10, 11. **Steering:** technical-architecture, security, data-integrity.
**Hard rules:**
- Every mutation: authenticate, authorize, validate with Zod, then call a service.
- User id comes from the session only. Queries for user data are scoped by user id.
- Only `lib/db` imports Prisma. JSON column parsing stays in `lib/db`.
- Imports and seeds never set `VERIFIED`.
**Done means:** integration tests for the service pass, including a cross-user access test.
