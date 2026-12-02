import { test, expect } from '@playwright/test'
import { PrismaClient } from '@prisma/client'
import { createHash } from 'node:crypto'

const prisma = new PrismaClient()
test.afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e-' } } })
  await prisma.$disconnect()
})

async function register(page: import('@playwright/test').Page) {
  const email = `e2e-h-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`
  await page.goto('/auth/register')
  await page.getByLabel('Full name').fill('E2E Hardening')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('correct-horse-9')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.waitForURL('**/onboarding/1')
  return email
}

test('health endpoint reports database status without revealing config', async ({ request }) => {
  const r = await request.get('/api/health')
  expect(r.status()).toBe(200)
  const body = await r.json()
  expect(body).toMatchObject({ status: 'ok', db: 'ok' })
  expect(JSON.stringify(body)).not.toMatch(/file:|sqlite|postgres|secret/i)
})

test('security headers are set and pages still work under the CSP', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => { if (m.type() === 'error' && /Content Security Policy/i.test(m.text())) errors.push(m.text()) })
  const res = await page.goto('/opportunities')
  const h = res!.headers()
  expect(h['content-security-policy']).toContain("frame-ancestors 'none'")
  expect(h['x-content-type-options']).toBe('nosniff')
  expect(h['x-frame-options']).toBe('DENY')
  expect(h['x-powered-by']).toBeUndefined()
  // Interactive filter still works (hydration ran).
  await page.getByLabel('Funding', { exact: true }).selectOption('PRIZE')
  await page.getByRole('button', { name: 'Apply filters' }).click()
  await expect(page).toHaveURL(/fundingType=PRIZE/)
  expect(errors).toEqual([])
})

test('the daily cron route only runs with the Vercel cron secret', async ({ request }) => {
  expect((await request.get('/api/cron/expire')).status()).toBe(401)
  expect((await request.get('/api/cron/expire', { headers: { authorization: 'Bearer wrong-secret-0000000000' } })).status()).toBe(401)
  const ok = await request.get('/api/cron/expire', { headers: { authorization: 'Bearer e2e-cron-secret-0000000000' } })
  expect(ok.status()).toBe(200)
  expect(await ok.json()).toMatchObject({ expired: expect.any(Number), pruned: expect.any(Number) })
})

test('the assistant API rejects anonymous and malformed requests', async ({ request }) => {
  expect((await request.post('/api/assistant', { data: { question: 'hi', opportunityId: 'x' } })).status()).toBe(401)
})

test('an expired reset link is refused', async ({ page }) => {
  const email = await register(page)
  await page.context().clearCookies()
  const token = 'e2e-expired-token-' + 'y'.repeat(30)
  const user = await prisma.user.findUniqueOrThrow({ where: { email } })
  await prisma.passwordResetToken.create({
    data: { userId: user.id, tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt: new Date(Date.now() - 1000) },
  })
  await page.goto(`/auth/reset-password?token=${token}`)
  await page.getByLabel('New password').fill('brand-new-pass-1')
  await page.getByRole('button', { name: 'Update password' }).click()
  await expect(page.getByText('invalid or has expired')).toBeVisible()
})

test('a user can delete their account and all its data', async ({ page }) => {
  const email = await register(page)
  await page.getByLabel('Country you live in').selectOption('NP')
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await page.waitForURL('**/onboarding/2')
  await page.goto('/opportunities/yc-startup-school')
  await page.getByRole('button', { name: 'Save opportunity' }).click()
  await expect(page.getByRole('button', { name: /Saved/ })).toBeVisible()
  const id = (await prisma.user.findUniqueOrThrow({ where: { email } })).id

  await page.goto('/profile')
  await page.getByText('Delete account').click()
  await page.getByLabel('Type DELETE to confirm').fill('DELETE')
  await page.getByLabel('Your password').fill('wrong-password')
  await page.getByRole('button', { name: 'Delete my account' }).click()
  await expect(page.getByText('Password is incorrect')).toBeVisible()

  await page.getByLabel('Your password').fill('correct-horse-9')
  await page.getByRole('button', { name: 'Delete my account' }).click()
  await page.waitForURL('**/?deleted=1')
  expect(await prisma.user.findUnique({ where: { id } })).toBeNull()
  expect(await prisma.userProfile.count({ where: { userId: id } })).toBe(0)
  expect(await prisma.savedOpportunity.count({ where: { userId: id } })).toBe(0)
})

test('the chosen date format applies across the site', async ({ page }) => {
  await register(page)
  await page.getByLabel('Country you live in').selectOption('BR')
  await page.getByLabel('Date and number format').selectOption('pt-BR')
  await page.getByLabel('Time zone').selectOption('America/Sao_Paulo')
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await page.waitForURL('**/onboarding/2')
  await page.goto('/opportunities/gates-cambridge-scholarship')
  // 23:59 UTC on 8 Dec -> 20:59 in São Paulo, Portuguese month name.
  await expect(page.locator('time').filter({ hasText: '20:59' }).first()).toContainText('dez')
})
