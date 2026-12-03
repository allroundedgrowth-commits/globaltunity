// Message catalogues (spec 01 R4.1). English is complete; fr, es, pt (Brazilian) and sw are
// drafts covering navigation, footer, sign-in and registration. Missing keys fall back to English.

import en from '../../messages/en.json'
import fr from '../../messages/fr.json'
import es from '../../messages/es.json'
import pt from '../../messages/pt.json'
import sw from '../../messages/sw.json'

type Catalogue = typeof en
type Partial2<T> = { [S in keyof T]?: Partial<T[S]> }

export const LOCALES = ['en', 'fr', 'es', 'pt', 'sw'] as const
export type Locale = (typeof LOCALES)[number]
/** Each language's own name, for the switcher. */
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', fr: 'Français', es: 'Español', pt: 'Português', sw: 'Kiswahili' }

const CATALOGUES: Record<Locale, Partial2<Catalogue>> = { en, fr, es, pt, sw }

export const isLocale = (v: unknown): v is Locale => typeof v === 'string' && (LOCALES as readonly string[]).includes(v)

/** The best supported locale for an Accept-Language header, or English. */
export function negotiateLocale(header: string | null | undefined): Locale {
  const prefs = (header ?? '')
    .split(',')
    .map((part) => {
      const [tag, q] = part.trim().split(';q=')
      return { lang: tag.toLowerCase().split('-')[0], q: q ? Number(q) : 1 }
    })
    .filter((p) => p.lang && !Number.isNaN(p.q))
    .sort((a, b) => b.q - a.q)
  return prefs.map((p) => p.lang).find(isLocale) ?? 'en'
}

/** One section of the catalogue in the given locale, with English filling any gaps. */
export function messages<S extends keyof Catalogue>(section: S, locale: string = 'en'): Catalogue[S] {
  const loc = isLocale(locale) ? locale : 'en'
  return { ...en[section], ...(CATALOGUES[loc][section] ?? {}) } as Catalogue[S]
}

export function t<S extends keyof Catalogue>(section: S, key: keyof Catalogue[S] & string, locale: string = 'en'): string {
  return (messages(section, locale) as Record<string, string>)[key] ?? key
}
