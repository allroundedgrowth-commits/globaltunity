import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  workers: 1, // tests share one SQLite database
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3100',
    launchOptions: { args: ['--no-sandbox'] },
  },
  webServer: {
    command: 'npx next start -p 3100',
    // The test server is always localhost, so it trusts its own host (CI has no .env).
    env: { RATE_LIMIT_SCALE: '100', EMAIL_OUTBOX: 'true', NEXT_PUBLIC_APP_URL: 'http://localhost:3100', AUTH_TRUST_HOST: 'true', CRON_SECRET: 'e2e-cron-secret-0000000000', LINK_CHECKS: 'off' },
    url: 'http://localhost:3100/auth/login',
    reuseExistingServer: false,
    timeout: 60_000,
  },
})
