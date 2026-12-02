import { test, expect, type Page } from '@playwright/test'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
test.afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e-' } } })
  await prisma.$disconnect()
})

const titles = async (page: Page) => (await page.locator('article h3').allTextContents()).map((t) => t.trim())
const count = async (page: Page) => Number((await page.getByText(/opportunit(y|ies) found/).textContent())!.match(/\d+/)![0])

test('country filter: residence rules, opt-in for unstated, citizenship exclusions', async ({ page }) => {
  await page.goto('/opportunities?country=NG')
  const ng = await titles(page)
  expect(ng).toEqual(expect.arrayContaining(['Gates Cambridge Scholarship', 'Obama Foundation Leaders: Africa', 'Y Combinator Startup School']))
  expect(ng).not.toContain('Wellcome Career Development Awards') // countries not stated

  await page.goto('/opportunities?country=NG&includeUnstated=true')
  expect(await titles(page)).toContain('Wellcome Career Development Awards')

  // UK citizens are excluded from Gates; a German resident with Kenyan citizenship qualifies for Leaders Africa.
  await page.goto('/opportunities?country=FR&citizenship=GB')
  expect(await titles(page)).not.toContain('Gates Cambridge Scholarship')
  await page.goto('/opportunities?country=DE&citizenship=KE')
  expect(await titles(page)).toContain('Obama Foundation Leaders: Africa')
  await page.goto('/opportunities?country=DE&citizenship=US')
  expect(await titles(page)).not.toContain('Obama Foundation Leaders: Africa')
})

test('open-now filter, deadline sort and age filter', async ({ page }) => {
  await page.goto('/opportunities?openNow=true&sort=deadline')
  const open = await titles(page)
  expect(open.slice(0, 2)).toEqual(['Obama Foundation Leaders: Africa', 'Gates Cambridge Scholarship']) // 4 Dec, then 8 Dec
  expect(open).toContain('Y Combinator Startup School') // rolling
  expect(open).not.toContain('Chevening Scholarships') // closed round

  await page.goto('/opportunities?age=50')
  expect(await titles(page)).not.toContain('Obama Foundation Leaders: Africa') // 24-45
  await page.goto('/opportunities?age=30')
  expect(await titles(page)).toContain('Obama Foundation Leaders: Africa')
})

test('invalid parameters are ignored instead of breaking the page', async ({ page }) => {
  const all = await prisma.opportunity.count({ where: { status: 'ACTIVE' } })
  await page.goto('/opportunities?age=abc&country=ZZ&sort=nope&page=-4&category=%27%3B--')
  expect(await count(page)).toBe(all)
})

test('submitting the form applies filters and chips remove them', async ({ page }) => {
  await page.goto('/opportunities')
  await page.getByLabel('Funding', { exact: true }).selectOption('PRIZE')
  await page.getByRole('button', { name: 'Apply filters' }).click()
  await expect(page).toHaveURL(/fundingType=PRIZE/)
  expect(await titles(page)).toEqual(['EF Hult Prize'])

  await page.getByRole('list', { name: 'Active filters' }).getByRole('link').click()
  await expect(page).not.toHaveURL(/fundingType/)
  expect(await count(page)).toBeGreaterThan(1)
})

test.describe('deadlines in the viewer time zone', () => {
  test.use({ timezoneId: 'Asia/Kolkata', locale: 'en-GB' })
  test('detail page shows local and provider time, source and exclusions', async ({ page }) => {
    await page.goto('/opportunities/gates-cambridge-scholarship')
    // 8 Dec 2026 23:59 UTC is 9 Dec 05:29 in India.
    await expect(page.locator('time').filter({ hasText: '9 Dec 2026' }).first()).toContainText('05:29')
    await expect(page.getByText('Provider time:')).toContainText('8 Dec 2026')
    await expect(page.getByText('Citizens not eligible')).toBeVisible()
    await expect(page.getByRole('definition').filter({ hasText: 'United Kingdom' })).toBeVisible()
    await expect(page.getByText('Checked, awaiting review').first()).toBeVisible()
    await expect(page.getByRole('link', { name: /Gates Cambridge Trust/ })).toHaveAttribute('href', 'https://www.gatescambridge.org/apply/timeline/')
    // Unstated fields are shown as such rather than hidden.
    await expect(page.getByText('Not stated').first()).toBeVisible()
  })
})

test('"Use my profile" applies the signed-in user\'s details', async ({ page }) => {
  const email = `e2e-prof-${Date.now()}@example.com`
  await page.goto('/auth/register')
  await page.getByLabel('Full name').fill('E2E Profile')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('correct-horse-9')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.waitForURL('**/onboarding/1')
  await page.getByLabel('Country you live in').selectOption('KE')
  await page.getByLabel('Country of citizenship (optional)').selectOption('KE')
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await page.waitForURL('**/onboarding/2')

  await page.goto('/opportunities')
  await page.getByRole('link', { name: 'Use my profile' }).click()
  await expect(page).toHaveURL(/country=KE/)
  await expect(page).toHaveURL(/citizenship=KE/)
  expect(await titles(page)).toContain('Obama Foundation Leaders: Africa')
})

test.describe('dates follow the viewer locale too', () => {
  test.use({ timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' })
  test('Brazilian viewer sees Portuguese date format in their own zone', async ({ page }) => {
    await page.goto('/opportunities/gates-cambridge-scholarship')
    // 23:59 UTC on 8 Dec is 20:59 in São Paulo (UTC-3).
    await expect(page.locator('time').filter({ hasText: '20:59' }).first()).toContainText('dez')
  })
})
