// Named policy sets are separate from the broad geographic REGION_BY_PREFIX grouping.
// Use these when a programme explicitly says EU/EEA, not when it says Europe.
export const EU_COUNTRIES = ['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE'] as const
export const EEA_COUNTRIES = [...EU_COUNTRIES, 'IS','LI','NO'] as const
export const EUROPE_COUNTRIES = ['AL','AD','AT','BY','BE','BA','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IS','IE','IT','XK','LV','LI','LT','LU','MT','MD','MC','ME','NL','MK','NO','PL','PT','RO','RU','SM','RS','SK','SI','ES','SE','CH','TR','UA','GB','VA'] as const
export function isEuMember(code: string | null | undefined): boolean { return !!code && (EU_COUNTRIES as readonly string[]).includes(code.toUpperCase()) }
export function isEeaMember(code: string | null | undefined): boolean { return !!code && (EEA_COUNTRIES as readonly string[]).includes(code.toUpperCase()) }
export function isEuropeanCountry(code: string | null | undefined): boolean { return !!code && (EUROPE_COUNTRIES as readonly string[]).includes(code.toUpperCase()) }
