// Country data adapter. Names and codes come from the maintained `i18n-iso-countries`
// dataset (ISO 3166-1 alpha-2). Only the region grouping is maintained here.

import iso from 'i18n-iso-countries'
import en from 'i18n-iso-countries/langs/en.json'

iso.registerLocale(en)

export interface Country {
  code: string // ISO 3166-1 alpha-2
  name: string
  region: string
  flag: string
}

const REGION_BY_PREFIX: Record<string, string[]> = {
  'South Asia': ['AF', 'BD', 'BT', 'IN', 'MV', 'NP', 'PK', 'LK'],
  'Southeast Asia': ['BN', 'KH', 'TL', 'ID', 'LA', 'MY', 'MM', 'PH', 'SG', 'TH', 'VN'],
  'East Asia': ['CN', 'JP', 'KR', 'KP', 'MN', 'TW', 'HK', 'MO'],
  'Central Asia & Caucasus': ['AM', 'AZ', 'GE', 'KZ', 'KG', 'TJ', 'TM', 'UZ'],
  'Middle East': ['BH', 'IR', 'IQ', 'IL', 'JO', 'KW', 'LB', 'OM', 'PS', 'QA', 'SA', 'SY', 'TR', 'AE', 'YE'],
  Africa: [
    'DZ', 'AO', 'BJ', 'BW', 'BF', 'BI', 'CM', 'CV', 'CF', 'TD', 'KM', 'CG', 'CD', 'DJ', 'EG', 'GQ', 'ER', 'SZ', 'ET',
    'GA', 'GM', 'GH', 'GN', 'GW', 'CI', 'KE', 'LS', 'LR', 'LY', 'MG', 'MW', 'ML', 'MR', 'MU', 'MA', 'MZ', 'NA', 'NE',
    'NG', 'RW', 'ST', 'SN', 'SC', 'SL', 'SO', 'ZA', 'SS', 'SD', 'TZ', 'TG', 'TN', 'UG', 'ZM', 'ZW', 'EH', 'YT', 'RE', 'SH',
  ],
  Europe: [
    'AL', 'AD', 'AT', 'BY', 'BE', 'BA', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IS', 'IE',
    'IT', 'XK', 'LV', 'LI', 'LT', 'LU', 'MT', 'MD', 'MC', 'ME', 'NL', 'MK', 'NO', 'PL', 'PT', 'RO', 'RU', 'SM', 'RS',
    'SK', 'SI', 'ES', 'SE', 'CH', 'UA', 'GB', 'VA', 'FO', 'GI', 'GG', 'IM', 'JE', 'AX', 'SJ',
  ],
  'North America': ['CA', 'MX', 'US', 'GL', 'PM', 'BM'],
  'Latin America & Caribbean': [
    'AG', 'AR', 'BS', 'BB', 'BZ', 'BO', 'BR', 'CL', 'CO', 'CR', 'CU', 'DM', 'DO', 'EC', 'SV', 'GD', 'GT', 'GY', 'HT',
    'HN', 'JM', 'NI', 'PA', 'PY', 'PE', 'KN', 'LC', 'VC', 'SR', 'TT', 'UY', 'VE', 'AW', 'AI', 'KY', 'CW', 'SX', 'BQ',
    'FK', 'GF', 'GP', 'MQ', 'MS', 'PR', 'BL', 'MF', 'TC', 'VG', 'VI', 'GS',
  ],
  Oceania: [
    'AU', 'FJ', 'KI', 'MH', 'FM', 'NR', 'NZ', 'PW', 'PG', 'WS', 'SB', 'TO', 'TV', 'VU', 'AS', 'CK', 'GU', 'MP', 'NC',
    'NU', 'NF', 'PF', 'PN', 'TK', 'WF', 'CX', 'CC', 'HM', 'UM',
  ],
}

const REGION_OF = new Map<string, string>()
for (const [region, codes] of Object.entries(REGION_BY_PREFIX)) for (const c of codes) REGION_OF.set(c, region)

// Flags are derived from the code (regional indicator symbols), not typed by hand.
function flagFor(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return '🌍'
  return String.fromCodePoint(...[...code].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65))
}

export const COUNTRIES: Country[] = Object.keys(iso.getAlpha2Codes())
  .filter((code) => code !== 'AQ' && code !== 'BV' && code !== 'TF' && code !== 'IO') // uninhabited or no resident population
  .map((code) => ({
    code,
    name: iso.getName(code, 'en') ?? code,
    region: REGION_OF.get(code) ?? 'Other',
    flag: flagFor(code),
  }))
  .sort((a, b) => a.name.localeCompare(b.name))

export const COUNTRY_MAP = new Map(COUNTRIES.map((c) => [c.code, c]))

export const isValidCountryCode = (code: string) => COUNTRY_MAP.has(code)
export const getCountryName = (code: string) => COUNTRY_MAP.get(code)?.name ?? code
export const getCountryFlag = (code: string) => COUNTRY_MAP.get(code)?.flag ?? '🌍'

export function getCountriesByRegion(): Map<string, Country[]> {
  const out = new Map<string, Country[]>()
  for (const c of COUNTRIES) out.set(c.region, [...(out.get(c.region) ?? []), c])
  return out
}
