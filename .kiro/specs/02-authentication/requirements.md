# Requirements: Authentication

### R1 Registration
1. WHEN a visitor submits name, email and a password of at least 8 characters THEN the system SHALL create a user with role `USER` and an empty profile.
2. WHEN the email already exists THEN the system SHALL reject with a validation error that does not reveal other account details beyond the conflict.
3. Input SHALL be validated with Zod; emails SHALL be normalised to lowercase.

### R2 Login and logout
1. WHEN credentials are valid THEN a session SHALL be created containing `id` and `role`.
2. WHEN credentials are invalid THEN the response SHALL be one generic message.
3. WHEN a user logs out THEN the session SHALL end and protected pages SHALL redirect to login.
4. Login, register and reset endpoints SHALL be rate limited.

### R3 Password recovery
1. WHEN a user requests a reset THEN the response SHALL be identical whether or not the email exists.
2. Reset tokens SHALL be random, stored hashed, single use, and expire within 60 minutes.
3. WHEN a token is valid THEN the user MAY set a new password, and all earlier tokens SHALL be invalidated.
4. In development the reset link SHALL be written to the server log; production requires an email provider.

### R4 Route protection
1. Middleware SHALL redirect unauthenticated users from `/dashboard`, `/profile`, `/applications`, `/onboarding` to login.
2. `/admin/**` and `/api/admin/**` SHALL require role `ADMIN` or `SUPER_ADMIN`, enforced in middleware and again in each handler.
