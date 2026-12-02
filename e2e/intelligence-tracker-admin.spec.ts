import { test, expect, type Page } from '@playwright/test'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
const PASSWORD = 'correct-horse-9'
const E2E_TITLE = 'E2E Admin Test Scholarship'
const E2E_SUB = 'E2E Submitted Fellowship'

test.afterAll(async () => {
  await prisma.opportunity.deleteMany({ where: { title: { in: [E2E_TITLE, E2E_SUB] } } })
  await prisma.opportunitySubmission.deleteMany({ where: { title: E2E_SUB } })
  await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e-' } } })
  await prisma.$disconnect()
})

async function registerWithProfile(page: Page, country: string, citizenship: string, dob: string) {
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`
  await page.goto('/auth/register')
  await page.getByLabel('Full name').fill('E2E Tester')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.waitForURL('**/onboarding/1')
  await page.getByLabel('Country you live in').selectOption(country)
  await page.getByLabel('Country of citizenship (optional)').selectOption(citizenship)
  await page.getByLabel('Date of birth (optional)').fill(dob)
  await page.getByRole('button', { name: 'Save and continue' }).click()
  await page.waitForURL('**/onboarding/2')
  return email
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/auth/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL('**/dashboard')
}

test('match panel: explains eligibility from real rules', async ({ page }) => {
  // Kenyan citizen living in Germany, aged 30: Leaders Africa accepts residence OR citizenship.
  await registerWithProfile(page, 'DE', 'KE', '1996-06-01')
  await page.goto('/opportunities/obama-foundation-leaders-africa')
  const panel = page.getByRole('region', { name: 'Your match' })
  await expect(panel.getByText('Why you match')).toBeVisible()
  await expect(panel.getByText(/Eligible through .*Kenya citizenship/).first()).toBeVisible()
  await expect(panel.getByText(/within the limit of 24 to 45/).first()).toBeVisible()
  await expect(panel.getByText('Not Eligible', { exact: true })).toHaveCount(0)

  // UK citizen: Gates Cambridge must say not eligible, with the reason.
  await page.context().clearCookies()
  await registerWithProfile(page, 'FR', 'GB', '1998-01-01')
  await page.goto('/opportunities/gates-cambridge-scholarship')
  const gates = page.getByRole('region', { name: 'Your match' })
  await expect(gates.getByText('Not Eligible', { exact: true })).toBeVisible()
  await expect(gates.getByText('United Kingdom citizens are not eligible').first()).toBeVisible()
})

test('browse sorts by match for signed-in users and shows match chips', async ({ page }) => {
  await registerWithProfile(page, 'NG', 'NG', '1995-03-10')
  await page.goto('/opportunities')
  await expect(page.getByRole('combobox', { name: 'Sort by' })).toHaveValue('relevance')
  await expect(page.getByRole('option', { name: 'Best match for me' })).toHaveCount(1)
  // The first card is never a listing the user cannot apply to.
  const first = page.locator('article').first()
  await expect(first.getByText(/Strong Match|Eligible|Potential Match/)).toBeVisible()
})

test('assistant answers from the listing, labelled, without an AI key', async ({ page }) => {
  await registerWithProfile(page, 'NG', 'NG', '1995-03-10')
  await page.goto('/opportunities/gates-cambridge-scholarship')
  const chat = page.getByRole('region', { name: 'Ask about this opportunity' })
  await chat.getByRole('button', { name: 'What do I need to submit?' }).click()
  await expect(chat.getByText('From the listing').first()).toBeVisible()
  await expect(chat.getByText(/Gates Cambridge funding sections and references/)).toBeVisible()
  await expect(chat.getByText(/AI suggestions are unavailable/)).toBeVisible()
  // Text with HTML is shown as text, not run.
  await chat.getByLabel('Your question').fill('<img src=x onerror=alert(1)> am I eligible?')
  await chat.getByRole('button', { name: 'Send' }).click()
  await expect(chat.getByText('<img src=x onerror=alert(1)> am I eligible?')).toBeVisible()
  await expect(chat.getByText(/^Assessment:/)).toBeVisible()
})

test('tracker: start, checklist, status, dashboard radar', async ({ page }) => {
  await registerWithProfile(page, 'NG', 'NG', '1995-03-10')
  await page.goto('/opportunities/gates-cambridge-scholarship')
  await page.getByRole('button', { name: 'Track my application' }).click()
  await page.waitForURL(/\/applications\/[a-z0-9]+$/)

  await expect(page.getByText('(from the listing)').first()).toBeVisible()
  await expect(page.getByText('0% done')).toBeVisible()
  await page.getByLabel('New checklist item').fill('Ask my supervisor for a reference')
  await page.getByRole('button', { name: 'Add' }).click()
  await expect(page.getByText('Ask my supervisor for a reference')).toBeVisible()
  await page.getByRole('checkbox').first().check()
  await expect(page.getByText(/^\d+% done$/)).not.toHaveText('0% done')

  // Gates closes 8 Dec: within 14 days, so the dashboard must flag it.
  await page.goto('/dashboard')
  const radar = page.getByRole('region', { name: 'Globetunity Radar' })
  await expect(radar.getByText(/1 deadline is coming up/)).toBeVisible()
  await expect(radar.getByText(/1 application needs your attention/)).toBeVisible()
  await expect(page.getByRole('region', { name: 'Active applications' }).getByText('Gates Cambridge Scholarship')).toBeVisible()

  await page.goto('/applications')
  await page.getByRole('link', { name: 'Gates Cambridge Scholarship' }).click()
  await page.getByLabel('Status').selectOption('APPLIED')
  await expect(page.getByText('Status set to Applied')).toBeVisible()
  await page.goto('/applications')
  await expect(page.getByRole('region', { name: /Submitted/ }).getByText('Gates Cambridge Scholarship')).toBeVisible()
})

test('another user cannot open someone else\'s application', async ({ page }) => {
  await registerWithProfile(page, 'IN', 'IN', '1994-01-01')
  await page.goto('/opportunities/yc-startup-school')
  await page.getByRole('button', { name: 'Track my application' }).click()
  await page.waitForURL(/\/applications\/[a-z0-9]+$/)
  const url = page.url()

  await page.context().clearCookies()
  await registerWithProfile(page, 'BR', 'BR', '1994-01-01')
  const res = await page.goto(url)
  expect(res!.status()).toBe(404)
})

test('report incorrect information reaches the admin queue', async ({ page }) => {
  const email = await registerWithProfile(page, 'NG', 'NG', '1995-03-10')
  await page.goto('/opportunities/hult-prize')
  await page.getByRole('button', { name: 'Report incorrect information' }).click()
  await page.getByLabel('What is wrong?').selectOption('DEADLINE')
  await page.getByLabel('Details').fill('The official page now lists the registration deadline.')
  await page.getByRole('button', { name: 'Send report' }).click()
  await expect(page.getByText('An administrator will check this listing')).toBeVisible()
  const user = await prisma.user.findUniqueOrThrow({ where: { email } })
  expect(await prisma.opportunityReport.count({ where: { userId: user.id, status: 'OPEN' } })).toBe(1)
})

test('admin: blocked for users; add, edit and verify for admins', async ({ page }) => {
  await registerWithProfile(page, 'NG', 'NG', '1995-03-10')
  await page.goto('/admin')
  await expect(page).not.toHaveURL(/\/admin/)

  await page.context().clearCookies()
  await signIn(page, 'admin@globetunity.local', 'dev-admin-password')
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'Data quality' })).toBeVisible()

  await page.goto('/admin/opportunities/new')
  await page.getByLabel('Title *').fill(E2E_TITLE)
  await page.getByLabel('Provider *').fill('E2E Foundation')
  await page.getByLabel('Type *').selectOption('scholarships')
  await page.getByLabel('Short description *').fill('Short description.')
  await page.getByLabel('Full description *').fill('Full description.')
  await page.getByLabel('Official application link *').fill('https://e2e.example.org/apply')
  await page.getByLabel('Eligible countries of residence').fill('NG, ke')
  // A deadline without a recorded source is refused.
  await page.getByLabel('Provider time zone (IANA)').fill('Africa/Lagos')
  await page.getByLabel('Closes').fill('2027-03-31T23:59')
  await page.getByRole('button', { name: 'Create opportunity' }).click()
  await expect(page.getByText('A closing date needs sourceUrl and sourceCheckedAt')).toBeVisible()
  await page.getByLabel('Source page').fill('https://e2e.example.org/rules')
  await page.getByLabel('Date you checked the source').fill('2026-12-01')
  await page.getByRole('button', { name: 'Create opportunity' }).click()
  await page.waitForURL(/\/admin\/opportunities\/(?!new)[a-z0-9]+$/)

  const row = await prisma.opportunity.findFirstOrThrow({ where: { title: E2E_TITLE } })
  expect(row.closingDate!.toISOString()).toBe('2027-03-31T22:59:00.000Z') // Lagos is UTC+1
  expect(JSON.parse(row.eligibleCountries!)).toEqual(['NG', 'KE'])

  await page.getByLabel('I checked every field listed above against this page today.').check()
  await page.getByRole('button', { name: 'Mark as verified' }).click()
  await expect(page.getByText('Marked as verified')).toBeVisible()
  expect((await prisma.opportunity.findUniqueOrThrow({ where: { id: row.id } })).verificationStatus).toBe('VERIFIED')

  // Changing eligibility drops it back to review.
  await page.getByLabel('Minimum age').fill('21')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByText(/back to “awaiting review”/)).toBeVisible()

  // The public page reflects the edit.
  await page.goto(`/opportunities/${row.slug}`)
  await expect(page.getByRole('definition').filter({ hasText: /^21 or older$/ })).toBeVisible()
})

test('a user submission is reviewed by an admin before it is published', async ({ page }) => {
  await registerWithProfile(page, 'PK', 'PK', '1997-02-02')
  await page.goto('/submit')
  await page.getByLabel('Title *').fill(E2E_SUB)
  await page.getByLabel('Provider *').fill('E2E Institute')
  await page.getByLabel('Type *').selectOption('fellowships')
  await page.getByLabel('Short description *').fill('Short.')
  await page.getByLabel('Full description *').fill('Full.')
  await page.getByLabel('Official application link *').fill('https://submitted.example.org')
  await expect(page.getByLabel('Checking status')).toHaveCount(0)
  await page.getByRole('button', { name: 'Submit for review' }).click()
  await expect(page.getByText('An administrator will review it')).toBeVisible()

  await page.goto('/opportunities?q=E2E%20Submitted')
  await expect(page.getByText(E2E_SUB)).toHaveCount(0)

  await page.context().clearCookies()
  await signIn(page, 'admin@globetunity.local', 'dev-admin-password')
  await page.goto('/admin/submissions')
  const item = page.getByRole('listitem').filter({ hasText: E2E_SUB })
  await item.getByLabel('Review note').fill('Checked provider exists')
  await item.getByRole('button', { name: 'Approve and publish' }).click()
  await page.waitForURL(/\/admin\/opportunities\/[a-z0-9]+$/)
  await page.goto('/opportunities?q=E2E%20Submitted')
  await expect(page.getByText(E2E_SUB)).toBeVisible()
})
