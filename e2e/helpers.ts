import type { Page } from '@playwright/test'
import { PrismaClient } from '@prisma/client'
import { codeAt, stepOf } from '../src/lib/auth/totp'
import { DEV_ADMIN_TOTP_SECRET } from '../src/lib/auth/dev-totp'

const prisma = new PrismaClient()

/** A code the server will accept now: inside the ±1 step window and newer than the last one used. */
export async function freshCode(email: string, secret: string): Promise<string> {
  for (;;) {
    const u = await prisma.user.findUniqueOrThrow({ where: { email }, select: { totpLastStep: true } })
    const now = stepOf(new Date())
    for (const s of [now, now + 1]) if (u.totpLastStep === null || s > u.totpLastStep) return codeAt(secret, s)
    await new Promise((r) => setTimeout(r, 1000)) // both used: wait for the next 30-second step
  }
}

export async function signInWithCode(page: Page, email: string, password: string, secret: string, callbackUrl = '') {
  await page.goto(`/auth/login${callbackUrl ? `?callbackUrl=${encodeURIComponent(callbackUrl)}` : ''}`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByLabel('Authentication code').fill(await freshCode(email, secret))
  await page.getByRole('button', { name: 'Verify and sign in' }).click()
  await page.waitForURL(callbackUrl ? `**${callbackUrl}` : '**/dashboard')
}

export const signInAsDevAdmin = (page: Page, callbackUrl = '') =>
  signInWithCode(page, 'admin@globetunity.local', 'dev-admin-password', DEV_ADMIN_TOTP_SECRET, callbackUrl)
