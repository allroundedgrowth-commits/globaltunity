import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('the language switcher translates the menus and sign-in page, and remembers the choice', async ({ page }) => {
  await page.goto('/auth/login')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await page.goto('/')
  await page.getByLabel('Language').selectOption('sw')
  await expect(page.locator('html')).toHaveAttribute('lang', 'sw')
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Ingia' })).toBeVisible()
  await expect(page.getByText('Tafsiri hii ni rasimu')).toBeVisible()
  await page.goto('/auth/login')
  await expect(page.getByRole('heading', { name: 'Karibu tena' })).toBeVisible()
  await expect(page.getByLabel('Barua pepe')).toBeVisible()
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])
  await page.getByLabel('Lugha').selectOption('en')
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
})

test.describe('browser language', () => {
  test.use({ locale: 'fr-FR' })
  test('a French browser gets French without choosing', async ({ page }) => {
    await page.goto('/auth/register')
    await expect(page.getByRole('heading', { name: 'Créez votre compte' })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
  })
})
