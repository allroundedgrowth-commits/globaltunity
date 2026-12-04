import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { signInAsDevAdmin } from './helpers'

test.use({ viewport: { width: 390, height: 844 } })

test('an admin can reach the dashboard from the mobile menu', async ({ page }) => {
  await signInAsDevAdmin(page)
  const menu = page.getByRole('button', { name: 'Toggle menu' })
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await menu.click()
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('#mobile-menu')).toBeVisible()
  await page.locator('#mobile-menu').getByRole('link', { name: 'Admin', exact: true }).click()
  await page.waitForURL('**/admin')
  await expect(page.getByRole('heading', { name: 'Curation desk', level: 1 })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Curation desk' })).toHaveAttribute('aria-current', 'page')
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations).toEqual([])
})

test('admin section navigation identifies the current page', async ({ page }) => {
  await signInAsDevAdmin(page, '/admin/opportunities')
  const nav = page.getByRole('navigation', { name: 'Admin' })
  await expect(nav.getByRole('link', { name: 'Opportunities' })).toHaveAttribute('aria-current', 'page')
  await expect(nav.getByRole('link', { name: 'Curation desk' })).not.toHaveAttribute('aria-current', 'page')
})
