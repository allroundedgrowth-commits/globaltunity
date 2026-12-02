// Message catalogue access (spec 01 R4.1). English is the only locale today; adding one
// means adding messages/<locale>.json with the same keys. Missing keys fall back to English.

import en from '../../messages/en.json'

type Catalogue = typeof en
export const LOCALES = { en } satisfies Record<string, Catalogue>
export type Locale = keyof typeof LOCALES

export function t<S extends keyof Catalogue>(section: S, key: keyof Catalogue[S] & string, locale: string = 'en'): string {
  const cat = (LOCALES as Record<string, Catalogue>)[locale.split('-')[0]] ?? en
  return ((cat[section] as Record<string, string>)[key] ?? (en[section] as Record<string, string>)[key] ?? key) as string
}
