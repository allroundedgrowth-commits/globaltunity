import { test, expect } from '@playwright/test'
import { PrismaClient } from '@prisma/client'
import { freshCode, signInWithCode } from './helpers'

const prisma = new PrismaClient()
const PASSWORD = 'correct-horse-9'
test.afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e-2fa-' } } })
  await prisma.$disconnect()
})

test('a new admin must enrol before reaching admin pages, then signs in with a code or recovery code', async ({ page }) => {
  const email = `e2e-2fa-${Date.now()}@example.com`
  await page.goto('/auth/register')
  await page.getByLabel('Full name').fill('E2E New Admin')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.waitForURL('**/onboarding/1')
  await prisma.user.update({ where: { email }, data: { role: 'ADMIN' } })
  // A promotion takes effect at the next sign-in (the old session still says "user").
  await page.context().clearCookies()
  await page.goto('/auth/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL('**/dashboard')

  // Promoted, but no second factor: admin pages send them to set it up.
  await page.goto('/admin')
  await expect(page).toHaveURL(/\/account\/security\?reason=admin/)
  await expect(page.getByText('Admin pages need two-factor sign-in')).toBeVisible()

  await page.getByRole('button', { name: 'Set up two-factor sign-in' }).click()
  await expect(page.getByAltText('QR code for your authenticator app')).toBeVisible()
  const secret = (await page.getByTestId('totp-secret').textContent())!.replace(/\s/g, '')
  await page.getByLabel('Code from your app').fill('000000')
  await page.getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByText('That code does not match')).toBeVisible()
  await page.getByLabel('Code from your app').fill(await freshCode(email, secret))
  await page.getByRole('button', { name: 'Turn on' }).click()
  await expect(page.getByText('Two-factor sign-in is on.')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Recovery codes' }).getByRole('listitem')).toHaveCount(10)
  const codes = (await page.getByRole('list', { name: 'Recovery codes' }).getByRole('listitem').allTextContents()).map((c) => c.trim())
  expect(codes).toHaveLength(10)

  // The old session cannot be upgraded: sign in again.
  await page.getByRole('button', { name: 'I saved them. Sign in again' }).click()
  await page.waitForURL('**/auth/login?reauth=1')

  // Password alone is not enough; a wrong code is refused.
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByLabel('Authentication code')).toBeVisible()
  await page.getByLabel('Authentication code').fill('123456')
  await page.getByRole('button', { name: 'Verify and sign in' }).click()
  await expect(page.getByText('That code is not valid')).toBeVisible()

  await signInWithCode(page, email, PASSWORD, secret, '/admin')
  await expect(page.getByRole('heading', { name: 'Curation desk', level: 1 })).toBeVisible()

  // A recovery code works once.
  await page.context().clearCookies()
  for (const attempt of [1, 2]) {
    await page.goto('/auth/login')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill(PASSWORD)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.getByLabel('Authentication code').fill(codes[0])
    await page.getByRole('button', { name: 'Verify and sign in' }).click()
    if (attempt === 1) await page.waitForURL('**/dashboard')
    else await expect(page.getByText('That code is not valid')).toBeVisible()
    await page.context().clearCookies()
  }
})

test('users without two-factor sign in with a password as before', async ({ page }) => {
  const email = `e2e-2fa-plain-${Date.now()}@example.com`
  await page.goto('/auth/register')
  await page.getByLabel('Full name').fill('E2E Plain')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.waitForURL('**/onboarding/1')
  await page.context().clearCookies()
  await page.goto('/auth/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL('**/dashboard')
  await expect(page.getByLabel('Authentication code')).toHaveCount(0)
})
