/**
 * Fixed two-factor key for the development admin account (admin@globetunity.local).
 * Public on purpose, like the dev password: it only exists in development and CI seeds.
 * The production seed never uses it.
 */
export const DEV_ADMIN_TOTP_SECRET = 'GLOBETUNITYDEVADMINTOTPDEVONLY22'
