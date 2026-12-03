'use server'

import { cookies } from 'next/headers'
import prisma from '@/lib/db/client'
import { auth } from '@/lib/auth'
import { isLocale } from './i18n'
import { LOCALE_COOKIE } from './locale'

export async function setLocaleAction(locale: string) {
  if (!isLocale(locale)) return { ok: false as const }
  ;(await cookies()).set(LOCALE_COOKIE, locale, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax', httpOnly: false })
  const session = await auth()
  if (session?.user?.id) await prisma.userProfile.updateMany({ where: { userId: session.user.id }, data: { preferredLanguage: locale } })
  return { ok: true as const }
}
