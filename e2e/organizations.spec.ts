import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { PrismaClient } from '@prisma/client'
import { signInAsDevAdmin } from './helpers'

const prisma = new PrismaClient()
test.afterAll(async () => {
  await prisma.organization.deleteMany({ where: { name: { startsWith: 'E2E Org' } } })
  await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e-org-' } } })
  await prisma.$disconnect()
})
const axe = async (page: import('@playwright/test').Page) =>
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])

test('create an organisation, see its public page, and an admin verifies it', async ({ page, browser }) => {
  const name = `E2E Org ${Date.now()}`
  await page.goto('/auth/register')
  await page.getByLabel('Full name').fill('E2E Org Owner')
  await page.getByLabel('Email').fill(`e2e-org-${Date.now()}@example.com`)
  await page.getByLabel('Password').fill('org-pass-999')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.waitForURL('**/onboarding/1')

  await page.goto('/organizations')
  await axe(page)
  await page.getByLabel('Organisation name').fill(name)
  await page.getByLabel('Official website').fill('https://example.org')
  await page.getByRole('button', { name: 'Create organisation' }).click()
  await page.waitForURL('**/manage')
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
  await expect(page.getByText('Not verified yet.')).toBeVisible()
  await axe(page)

  // The submit page offers to submit on the organisation's behalf, preselected.
  await page.getByRole('link', { name: `Submit a listing for ${name}` }).click()
  await expect(page.getByLabel('Submit on behalf of')).toHaveValue(/.+/)

  const slug = page.url().split('org=')[1]
  await page.goto(`/organizations/${slug}`)
  await expect(page.getByText('Not verified by Globetunity')).toBeVisible()
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  await axe(page)

  const admin = await browser.newContext()
  const ap = await admin.newPage()
  await signInAsDevAdmin(ap, '/admin/organizations')
  await axe(ap)
  await ap.getByRole('button', { name: `Verify ${name}` }).click()
  await expect(ap.getByRole('button', { name: `Remove verification from ${name}` })).toBeVisible()
  await admin.close()

  await page.goto(`/organizations/${slug}`)
  await expect(page.getByText('Verified by Globetunity.')).toBeVisible()
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0)
})

test('admin feeds page works and refuses private feed addresses', async ({ browser }) => {
  const admin = await browser.newContext()
  const ap = await admin.newPage()
  await signInAsDevAdmin(ap, '/admin/feeds')
  await expect(ap.getByRole('heading', { name: 'Feeds', level: 1 })).toBeVisible()
  await axe(ap)
  await ap.getByLabel('Name').fill('Private test')
  await ap.getByLabel('Feed address (RSS or Atom)').fill('https://127.0.0.1/feed.xml')
  await ap.getByLabel('How is reuse of this feed allowed?').fill('Testing that private hosts are refused')
  await ap.getByRole('button', { name: 'Add feed' }).click()
  await expect(ap.getByText('not an IP address or internal host')).toBeVisible()
  await admin.close()
})
