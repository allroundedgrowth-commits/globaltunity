import { describe, it, expect } from 'vitest'
import en from '../../../messages/en.json'
import { LOCALES, messages, negotiateLocale, t } from '../i18n'

describe('i18n', () => {
  it('every draft locale translates every key in the translated sections', async () => {
    for (const loc of LOCALES.filter((l) => l !== 'en')) {
      const cat = (await import(`../../../messages/${loc}.json`)).default as Record<string, Record<string, string>>
      for (const section of ['nav', 'footer', 'auth'] as const) {
        expect(Object.keys(cat[section]).sort(), `${loc}.${section}`).toEqual(Object.keys(en[section]).sort())
        for (const [k, v] of Object.entries(cat[section])) expect(v.trim(), `${loc}.${section}.${k}`).not.toBe('')
      }
    }
  })

  it('falls back to English for missing sections and unknown locales', () => {
    expect(t('nav', 'signIn', 'fr')).toBe('Se connecter')
    expect(t('education', 'PHD', 'fr')).toBe('PhD / Doctorate') // not translated yet
    expect(messages('nav', 'xx').signIn).toBe('Sign in')
  })

  it('picks the best supported language from Accept-Language', () => {
    expect(negotiateLocale('sw-KE,sw;q=0.9,en;q=0.8')).toBe('sw')
    expect(negotiateLocale('de-DE,de;q=0.9,pt-BR;q=0.8')).toBe('pt')
    expect(negotiateLocale('de-DE')).toBe('en')
    expect(negotiateLocale(null)).toBe('en')
  })
})
