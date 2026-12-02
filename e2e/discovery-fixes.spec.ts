import { test, expect } from '@playwright/test'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

test.afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e-' } } })
  await prisma.$disconnect()
})

test('landing page figures match the database', async ({ page }) => {
  const active = await prisma.opportunity.count({ where: { status: 'ACTIVE' } })
  const categories = await prisma.opportunityCategory.count({ where: { isActive: true } })
  await page.goto('/')
  const stats = page.locator('section').nth(1)
  await expect(stats.getByText(String(active), { exact: true })).toBeVisible()
  await expect(stats.getByText(String(categories), { exact: true })).toBeVisible()
  await expect(page.getByText('190+')).toHaveCount(0)
  await expect(page.getByText('Example only')).toBeVisible()
})

test('unverified listing shows a notice and no verified badge', async ({ page }) => {
  const opp = await prisma.opportunity.findFirstOrThrow({ where: { verificationStatus: 'UNVERIFIED', status: 'ACTIVE' } })
  await page.goto(`/opportunities/${opp.slug}`)
  await expect(page.getByText('Not yet verified.')).toBeVisible()
  await expect(page.getByText('Verified', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Go to official application/ })).toHaveAttribute('href', opp.applicationUrl)
})

test('save toggles and the dashboard count follows', async ({ page }) => {
  const email = `e2e-save-${Date.now()}@example.com`
  await page.goto('/auth/register')
  await page.getByLabel('Full name').fill('E2E Saver')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('correct-horse-9')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.waitForURL('**/onboarding/1')

  const opp = await prisma.opportunity.findFirstOrThrow({ where: { status: 'ACTIVE' } })
  await page.goto(`/opportunities/${opp.slug}`)
  await page.getByRole('button', { name: 'Save opportunity' }).click()
  await expect(page.getByRole('button', { name: /Saved/ })).toHaveAttribute('aria-pressed', 'true')

  const user = await prisma.user.findUniqueOrThrow({ where: { email } })
  expect(await prisma.savedOpportunity.count({ where: { userId: user.id } })).toBe(1)

  await page.reload()
  await expect(page.getByRole('button', { name: /Saved/ })).toBeVisible()
  await page.getByRole('button', { name: /Saved/ }).click()
  await expect(page.getByRole('button', { name: 'Save opportunity' })).toBeVisible()
  expect(await prisma.savedOpportunity.count({ where: { userId: user.id } })).toBe(0)
})
