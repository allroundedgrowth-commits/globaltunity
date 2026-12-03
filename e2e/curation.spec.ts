import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { PrismaClient } from '@prisma/client'
import { signInAsDevAdmin } from './helpers'

const prisma = new PrismaClient()
const SLUG = `e2e-curation-${Date.now()}`
const MISS = `zq e2e unicorn grant ${Date.now() % 1000}`
test.afterAll(async () => {
  await prisma.opportunity.deleteMany({ where: { slug: SLUG } })
  await prisma.searchMiss.deleteMany({ where: { query: { startsWith: 'zq e2e unicorn grant' } } })
  await prisma.$disconnect()
})

test('curation desk: queues, still-correct re-check, no-result searches', async ({ page, browser }) => {
  const cat = await prisma.opportunityCategory.findFirstOrThrow({ where: { slug: 'scholarships' } })
  await prisma.opportunity.create({ data: {
    slug: SLUG, title: 'E2E Curation Scholarship', providerName: 'E2E Provider', categoryId: cat.id, shortDescription: 's', fullDescription: 'f',
    applicationUrl: 'https://example.org/apply', sourceUrl: 'https://example.org/source', sourceCheckedAt: new Date(Date.now() - 40 * 86_400_000),
    verificationStatus: 'VERIFIED', closingDate: new Date(Date.now() + 5 * 86_400_000),
  } })

  // A visitor searches for something that is not listed.
  const visitor = await browser.newPage()
  await visitor.goto(`/opportunities?q=${encodeURIComponent(MISS)}`)
  await expect(visitor.getByText('0 opportunities found')).toBeVisible()
  await visitor.close()

  await signInAsDevAdmin(page, '/admin')
  await expect(page.getByRole('heading', { name: 'Curation desk', level: 1 })).toBeVisible()
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])

  const recheck = page.getByRole('region', { name: 'Re-check due' })
  await expect(recheck.getByText('Official page last read 40 days ago')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Closing in 14 days' }).getByRole('link', { name: 'E2E Curation Scholarship', exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Searches with no results' }).getByText(MISS)).toBeVisible()

  const button = recheck.getByRole('button', { name: 'Mark E2E Curation Scholarship as still correct' })
  await expect(button).toBeDisabled()
  await recheck.getByRole('checkbox', { name: /E2E Curation Scholarship today and nothing changed/ }).check()
  await button.click()
  await expect(recheck.getByRole('status')).toContainText('Verification renewed for today')
  const row = await prisma.opportunity.findUniqueOrThrow({ where: { slug: SLUG } })
  expect(Date.now() - row.sourceCheckedAt!.getTime()).toBeLessThan(60_000)
  expect(row.verificationStatus).toBe('VERIFIED')
  // On the next load it has left the re-check queue.
  await page.reload()
  await expect(page.getByRole('region', { name: 'Re-check due' }).getByRole('link', { name: 'E2E Curation Scholarship', exact: true })).toHaveCount(0)
})
