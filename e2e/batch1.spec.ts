import { test, expect, type Page } from '@playwright/test'
import { PrismaClient } from '@prisma/client'
import { rmSync } from 'node:fs'

const prisma = new PrismaClient()
const PASSWORD = 'batch1-pass-9'
test.afterAll(async () => {
  // Users are deleted directly here, so remove their locally stored files too.
  for (const u of await prisma.user.findMany({ where: { email: { startsWith: 'e2e-b1-' } }, select: { id: true } })) rmSync(`.uploads/documents/${u.id}`, { recursive: true, force: true })
  await prisma.emailOutbox.deleteMany({ where: { to: { startsWith: 'e2e-b1-' } } })
  await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e-b1-' } } })
  await prisma.$disconnect()
})

async function register(page: Page, tag: string) {
  const email = `e2e-b1-${tag}-${Date.now()}@example.com`
  await page.goto('/auth/register')
  await page.getByLabel('Full name').fill(`E2E ${tag}`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.waitForURL('**/onboarding/1')
  return email
}

test('registration sends a confirmation email, and the link confirms the address', async ({ page }) => {
  const email = await register(page, 'verify')
  await page.goto('/dashboard')
  await expect(page.getByText(`Confirm ${email} to get deadline reminders`)).toBeVisible()

  const mail = await prisma.emailOutbox.findFirstOrThrow({ where: { to: email, subject: { contains: 'Confirm your email' } } })
  const link = /https?:\/\/\S+\/auth\/verify-email\?token=[a-f0-9]{64}/.exec(mail.text)![0]
  await page.goto(new URL(link).pathname + new URL(link).search)
  // Opening the link alone does not confirm it (mail scanners open links).
  expect((await prisma.user.findUniqueOrThrow({ where: { email } })).emailVerified).toBeNull()
  await page.getByRole('button', { name: 'Confirm my email' }).click()
  await expect(page.getByRole('status')).toContainText('Email confirmed')
  expect((await prisma.user.findUniqueOrThrow({ where: { email } })).emailVerified).not.toBeNull()

  await page.goto('/dashboard')
  await expect(page.getByText('to get deadline reminders')).toHaveCount(0)
})

test('documents: upload, download, and other users cannot reach them', async ({ page, browser }) => {
  await register(page, 'docs')
  await page.goto('/opportunities/gates-cambridge-scholarship')
  await page.getByRole('button', { name: 'Track my application' }).click()
  await page.waitForURL(/\/applications\/[a-z0-9]+$/)
  const appUrl = page.url()

  await page.getByLabel('Add a document').setInputFiles({ name: 'my-cv.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7\nhello\n') })
  await expect(page.getByRole('status')).toContainText('Uploaded my-cv.pdf')
  await expect(page.getByRole('list', { name: 'Your documents' })).toContainText('my-cv.pdf')

  // A file whose contents don't match its extension is refused.
  await page.getByLabel('Add a document').setInputFiles({ name: 'fake.pdf', mimeType: 'application/pdf', buffer: Buffer.from('<html>not a pdf</html>') })
  await expect(page.getByText("This file's contents don't match a .pdf file")).toBeVisible()

  const href = await page.getByRole('link', { name: 'Download my-cv.pdf' }).getAttribute('href')
  const res = await page.request.get(href!)
  expect(res.status()).toBe(200)
  expect(res.headers()['content-disposition']).toContain('attachment')
  expect(res.headers()['cache-control']).toContain('no-store')
  expect((await res.body()).toString()).toContain('%PDF-1.7')

  // Another signed-in user, and an anonymous visitor, get 404.
  const other = await browser.newContext()
  const p2 = await other.newPage()
  await register(p2, 'docs-other')
  expect((await p2.request.get(href!)).status()).toBe(404)
  expect((await p2.goto(appUrl))!.status()).toBe(404)
  const anon = await browser.newContext()
  expect((await anon.request.get(`http://localhost:3100${href}`)).status()).toBe(404)
  // Cross-site uploads are refused.
  const id = appUrl.split('/').pop()
  const cross = await page.request.post(`/api/applications/${id}/documents`, { headers: { origin: 'https://evil.example' }, multipart: { file: { name: 'x.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7') } } })
  expect(cross.status()).toBe(403)
  await other.close(); await anon.close()

  await page.getByRole('button', { name: 'Delete my-cv.pdf' }).click()
  await expect(page.getByRole('status')).toContainText('Deleted my-cv.pdf')
  expect((await page.request.get(href!)).status()).toBe(404)
})

test('sign out everywhere ends sessions on other devices', async ({ page, browser }) => {
  const email = await register(page, 'sessions')
  const laptop = await browser.newContext()
  const p2 = await laptop.newPage()
  await p2.goto('/auth/login')
  await p2.getByLabel('Email').fill(email)
  await p2.getByLabel('Password').fill(PASSWORD)
  await p2.getByRole('button', { name: 'Sign in' }).click()
  await p2.waitForURL('**/dashboard')

  await page.goto('/account/security')
  await page.getByRole('button', { name: 'Sign out everywhere' }).click()
  await page.waitForURL('**/auth/login?signedout=1')

  await p2.goto('/dashboard')
  await p2.waitForURL('**/auth/login**')
  await laptop.close()
})

test('reminder emails can be switched off', async ({ page }) => {
  const email = await register(page, 'toggle')
  await page.goto('/account/security')
  const box = page.getByRole('checkbox', { name: /Email me about a week before/ })
  await expect(box).toBeChecked()
  await box.uncheck()
  await expect(page.getByRole('status')).toContainText('Reminder emails are off')
  const u = await prisma.user.findUniqueOrThrow({ where: { email }, select: { profile: { select: { emailReminders: true } } } })
  expect(u.profile?.emailReminders).toBe(false)
})
