import { test, expect } from '@playwright/test'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
test.afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e-cp-' } } })
  await prisma.$disconnect()
})

test('changing the password signs out every session, then the new password works', async ({ page }) => {
  const email = `e2e-cp-${Date.now()}@example.com`
  await page.goto('/auth/register')
  await page.getByLabel('Full name').fill('E2E Change Password')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('first-pass-1')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.waitForURL('**/onboarding/1')

  await page.goto('/account/security')
  await expect(page.getByLabel('Authentication code')).toHaveCount(0) // two-factor is off
  await page.getByLabel('Current password').fill('wrong-pass-1')
  await page.getByLabel('New password', { exact: true }).fill('second-pass-2')
  await page.getByLabel('Confirm new password').fill('second-pass-2')
  await page.getByRole('button', { name: 'Change password', exact: true }).click()
  await expect(page.getByText('Current password is incorrect')).toBeVisible()

  await page.getByLabel('Current password').fill('first-pass-1')
  await page.getByRole('button', { name: 'Change password', exact: true }).click()
  // Changing the password ends every session, this one included.
  await page.waitForURL('**/auth/login?changed=1')
  await expect(page.getByText('signed out on every device')).toBeVisible()
  await page.goto('/dashboard')
  await page.waitForURL('**/auth/login**')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('first-pass-1')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByText('Invalid email or password')).toBeVisible()
  await page.getByLabel('Password').fill('second-pass-2')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(/\/(dashboard|onboarding)/)
})
