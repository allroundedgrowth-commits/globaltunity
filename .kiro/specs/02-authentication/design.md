# Design: Authentication

- Auth.js credentials provider with JWT sessions. The Prisma adapter is not needed with JWT sessions and credentials; remove it to avoid unused tables being implied.
- `lib/auth/config.ts` split into an edge-safe `auth.config.ts` (callbacks, pages, `authorized`) used by `middleware.ts`, and a Node-only part that does the bcrypt and Prisma lookup.
- Type augmentation for `session.user.id` and `session.user.role` in `types/next-auth.d.ts`.
- `requireUser()` and `requireRole(role)` helpers in `lib/auth/guards.ts`, used by server actions and route handlers.
- Role is re-read from the database on sensitive admin actions, so demotion takes effect before the JWT expires.
- Rate limiting: in-memory token bucket keyed by IP+email for development; interface allows a Redis implementation later.
- New table `PasswordResetToken(id, userId, tokenHash, expiresAt, usedAt)`.
- Pages: `/auth/login`, `/auth/register`, `/auth/forgot-password`, `/auth/reset-password`.
