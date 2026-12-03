// Server-side locale: the "locale" cookie set by the language switcher, then the browser's
// Accept-Language, then English.
import { cookies, headers } from 'next/headers'
import { isLocale, negotiateLocale, type Locale } from './i18n'

export const LOCALE_COOKIE = 'locale'

export async function getLocale(): Promise<Locale> {
  const c = (await cookies()).get(LOCALE_COOKIE)?.value
  if (isLocale(c)) return c
  return negotiateLocale((await headers()).get('accept-language'))
}
