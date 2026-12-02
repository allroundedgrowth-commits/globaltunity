import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
test.afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e-' } } })
  await prisma.$disconnect()
})

const found: string[] = []
const scan = async (page: import('@playwright/test').Page) => {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  const path = new URL(page.url()).pathname
  return r.violations.flatMap((v) => v.nodes.map((n) => `${path} | ${v.id} | ${n.target.join(' ')} | ${(n.any[0]?.message ?? '')}`))
}
const check = async (page: import('@playwright/test').Page) => { found.push(...(await scan(page))) }
test.afterEach(() => { const v = found.splice(0); expect(v).toEqual([]) })

for (const width of [375, 1280]) {
  test(`public pages have no WCAG A/AA violations at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    for (const path of ['/', '/opportunities', '/opportunities/gates-cambridge-scholarship', '/auth/login', '/auth/register']) {
      await page.goto(path)
      await check(page)
    }
  })
}

test('signed-in pages have no WCAG A/AA violations', async ({ page }) => {
  await page.goto('/auth/register')
  await page.getByLabel('Full name').fill('E2E A11y')
  await page.getByLabel('Email').fill(`e2e-a11y-${Date.now()}@example.com`)
  await page.getByLabel('Password').fill('correct-horse-9')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.waitForURL('**/onboarding/1')
  await check(page)
  await page.getByLabel('Country you live in').selectOption('NG')
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await page.waitForURL('**/onboarding/2')
  await page.goto('/opportunities/gates-cambridge-scholarship')
  await page.getByRole('button', { name: 'Track my application' }).click()
  await page.waitForURL(/\/applications\/[a-z0-9]+$/)
  for (const path of [page.url(), '/dashboard', '/applications', '/saved', '/profile', '/submit', '/opportunities/gates-cambridge-scholarship']) {
    await page.goto(path)
    await check(page)
  }
})

test('admin pages have no WCAG A/AA violations', async ({ page }) => {
  await page.goto('/auth/login')
  await page.getByLabel('Email').fill('admin@globetunity.local')
  await page.getByLabel('Password').fill('dev-admin-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL('**/dashboard')
  const opp = await prisma.opportunity.findFirstOrThrow({ where: { slug: 'gates-cambridge-scholarship' } })
  for (const path of ['/admin', '/admin/opportunities', `/admin/opportunities/${opp.id}`, '/admin/opportunities/new', '/admin/reports', '/admin/categories', '/admin/users', '/admin/duplicates', '/admin/submissions']) {
    await page.goto(path)
    await check(page)
  }
})
