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
    env: { RATE_LIMIT_SCALE: '100', EMAIL_OUTBOX: 'true', NEXT_PUBLIC_APP_URL: 'http://localhost:3100' },
    url: 'http://localhost:3100/auth/login',
    reuseExistingServer: false,
    timeout: 60_000,
  },
})
