---
inclusion: always
---

# Security

- Secrets only in environment variables. `.env` is gitignored; `.env.example` holds placeholders only. Never put keys in client code.
- Passwords hashed with bcrypt (cost 12). Minimum length 8. Generic login error messages to avoid account enumeration.
- Rate-limit login, registration, password reset and the assistant endpoint.
- Roles: `USER`, `ADMIN`, `SUPER_ADMIN`. Enforce in three places: middleware for `/admin`, a `requireRole()` helper in every admin route and server action, and UI hiding (UI hiding is cosmetic only).
- Only `SUPER_ADMIN` may change roles. The last super admin cannot be demoted.
- Validate every input with Zod. Use Prisma parameterized queries only; no raw SQL with interpolation.
- Render AI and user text as text, never with `dangerouslySetInnerHTML`. Convert markdown through a safe renderer.
- Outbound links to opportunity sources use `rel="noopener noreferrer"`. Only allow `https:` URLs when saving URLs.
- Document uploads (if built): allowlist types, size limit, store outside the web root, authorize each download.
- Seed credentials are for local development only. Deployment must refuse to seed default admin credentials.
- Send the assistant only the data it needs from the profile. Exclude email and name.
