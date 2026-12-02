---
inclusion: always
---

# Coding Conventions

- TypeScript strict. No `any` in new code; use `unknown` and narrow, or Zod-inferred types.
- Server components by default. Add `'use client'` only for interactivity.
- Business logic lives in `src/lib`, never in components or route handlers.
- Files: components `PascalCase.tsx`, modules `kebab-case.ts`. Imports use the `@/` alias.
- Mutations use server actions or route handlers that (1) authenticate, (2) authorize, (3) validate with Zod, (4) call a service.
- Never trust a client-supplied user id. Read it from the session.
- Do not add dependencies without a reason. Prefer the platform and existing libs.
- Do not write tests that mirror implementation. Test behaviour and invariants.
- Commit messages: imperative, scoped (`matching: fail when mandatory country unmet`).
- Do not write user-facing copy that claims things the data cannot support (e.g. "verified", "190+ countries") unless computed.
