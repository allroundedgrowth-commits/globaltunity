import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
test.afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e-bill-' } } })
  await prisma.$disconnect()
})

// The e2e server has no Paystack keys, so this checks the "not set up yet" state.
test('pricing and billing pages work before payments are set up', async ({ page, request }) => {
  await page.goto('/pricing')
  await expect(page.getByRole('heading', { name: 'Pricing', level: 1 })).toBeVisible()
  await expect(page.getByText('500 MB of document storage')).toBeVisible()
  await expect(page.getByText('Pro is not available to buy yet.')).toBeVisible()
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])

  const r = await request.post('/api/webhooks/paystack', { data: { event: 'charge.success' } })
  expect(r.status()).toBe(404)

  const email = `e2e-bill-${Date.now()}@example.com`
  await page.goto('/auth/register')
  await page.getByLabel('Full name').fill('E2E Billing')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('billing-pass-9')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.waitForURL('**/onboarding/1')
  await page.goto('/account/billing')
  await expect(page.getByText('You are on Free.')).toBeVisible()
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])
})
