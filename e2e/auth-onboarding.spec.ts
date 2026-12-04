import { test, expect, type Page } from '@playwright/test'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
const unique = () => `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`
const PASSWORD = 'correct-horse-9'

async function register(page: Page, email: string) {
  await page.goto('/auth/register')
  await page.getByLabel('Full name').fill('E2E User')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.waitForURL('**/onboarding/1')
}

test.afterAll(async () => {
  await prisma.emailOutbox.deleteMany({ where: { to: { startsWith: 'e2e-' } } })
  await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e-' } } })
  await prisma.$disconnect()
})

test('anonymous users are sent to login from protected and admin pages', async ({ page }) => {
  for (const path of ['/dashboard', '/profile', '/onboarding/1', '/admin']) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/auth\/login/)
  }
})

test('registration validates input and rejects duplicate email', async ({ page }) => {
  await page.goto('/auth/register')
  await page.getByLabel('Full name').fill('E2E User')
  await page.getByLabel('Email').fill(unique())
  await page.getByLabel('Password').fill('short')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByText('Use at least 8 characters')).toBeVisible()

  const email = unique()
  await register(page, email)

  await page.context().clearCookies()
  await page.goto('/auth/register')
  await page.getByLabel('Full name').fill('Someone Else')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByText('An account with this email already exists')).toBeVisible()
})

test('onboarding: country required, other steps skippable, data persists', async ({ page }) => {
  const email = unique()
  await register(page, email)

  // Step 1 cannot be saved without a country and has no skip button.
  await expect(page.getByRole('button', { name: 'Skip for now' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await expect(page.getByText('Choose a country from the list')).toBeVisible()

  // A country that was missing from the old hand-typed list.
  await page.getByLabel('Country you live in').selectOption('KZ')
  await page.getByLabel('Country of citizenship (optional)').selectOption('UZ')
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await page.waitForURL('**/onboarding/2')

  // GPA without a scale is rejected.
  await page.getByLabel('Grade / GPA (optional)').fill('3.6')
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await expect(page.getByText('Choose the scale your grade uses')).toBeVisible()
  await page.getByLabel('Out of').selectOption('4')
  await page.getByLabel('Field of study').fill('Civil Engineering')
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await page.waitForURL('**/onboarding/3')

  await page.getByLabel('Skills').fill('surveying, AutoCAD, surveying')
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await page.waitForURL('**/onboarding/4')

  await page.getByRole('button', { name: 'Skip for now' }).click()
  await page.waitForURL('**/onboarding/5')
  await page.getByLabel('Scholarships').check()
  await page.getByRole('button', { name: 'Finish' }).click()
  await page.waitForURL('**/dashboard')

  const user = await prisma.user.findUniqueOrThrow({ where: { email }, include: { profile: true } })
  const p = user.profile!
  expect(p.countryOfResidence).toBe('KZ')
  expect(p.countryOfCitizenship).toBe('UZ')
  expect(p.gpa).toBe(3.6)
  expect(p.gpaScale).toBe(4)
  expect(p.fieldOfStudy).toBe('Civil Engineering')
  expect(JSON.parse(p.skills!)).toEqual(['surveying', 'AutoCAD']) // de-duplicated
  expect(JSON.parse(p.preferredCategories!)).toEqual(['scholarships'])
  expect(p.onboardingComplete).toBe(true)
  expect(p.timeZone).toBeTruthy()

  // Dashboard numbers come from the database (new user: zero saved).
  await expect(page.getByRole('link', { name: /Saved\s*0/ })).toBeVisible()

  // Profile page shows stored values.
  await page.goto('/profile')
  await expect(page.getByLabel('Country you live in').first()).toHaveValue('KZ')
})

test('logout, wrong password, login, and non-admin blocked from /admin', async ({ page }) => {
  const email = unique()
  await register(page, email)
  await page.goto('/dashboard')

  await page.getByRole('button', { name: /E2E User/ }).click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.waitForURL('http://localhost:3100/')
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/auth\/login/)

  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('wrong-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByText('Invalid email or password')).toBeVisible()

  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL('**/dashboard')

  await page.goto('/admin')
  // Middleware admits the signed-in request so the database-backed admin layout
  // can decide using the current role. A regular user is sent back to their dashboard.
  await expect(page).toHaveURL(/\/dashboard/)
})

test('password reset: token works once and old password stops working', async ({ page }) => {
  const email = unique()
  await register(page, email)
  await page.context().clearCookies()

  await page.goto('/auth/forgot-password')
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Send reset link' }).click()
  await expect(page.getByText(/If an account exists/)).toBeVisible()

  // Same response for an unknown email.
  await page.getByLabel('Email').fill('nobody-here@example.com')
  await page.getByRole('button', { name: 'Send reset link' }).click()
  await expect(page.getByText(/If an account exists/)).toBeVisible()

  // The reset email lands in the development outbox; follow the link it contains.
  const mail = await prisma.emailOutbox.findFirstOrThrow({ where: { to: email }, orderBy: { createdAt: 'desc' } })
  expect(mail.subject).toBe('Reset your Globetunity password')
  const link = mail.text.match(/https?:\/\/\S+\/auth\/reset-password\?token=\S+/)![0]
  const path = new URL(link).pathname + new URL(link).search
  expect(await prisma.emailOutbox.count({ where: { to: 'nobody-here@example.com' } })).toBe(0)

  await page.goto(path)
  await page.getByLabel('New password').fill('brand-new-pass-1')
  await page.getByRole('button', { name: 'Update password' }).click()
  await expect(page.getByText('Password updated')).toBeVisible()

  // Reuse fails.
  await page.goto(path)
  await page.getByLabel('New password').fill('another-pass-22')
  await page.getByRole('button', { name: 'Update password' }).click()
  await expect(page.getByText('invalid or has expired')).toBeVisible()

  // Old password no longer works, new one does.
  await page.goto('/auth/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByText('Invalid email or password')).toBeVisible()
  await page.getByLabel('Password').fill('brand-new-pass-1')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL('**/dashboard')
})
