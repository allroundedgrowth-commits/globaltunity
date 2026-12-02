// Country eligibility. Pure: no I/O, no framework imports.
// Shared by search filters (Phase 2) and the matching engine (Phase 3, spec 06).

export type CountryVerdict = 'PASS' | 'FAIL' | 'UNKNOWN'

export interface CountryRules {
  /** Residence list. null = not stated by the provider. ["ALL"] = explicitly open. */
  eligibleCountries: string[] | null
  /** Citizenship list. null = no citizenship rule stated. */
  eligibleCitizenship: string[] | null
  excludedCountries: string[] | null
  excludedCitizenship: string[] | null
  /** ALL_LISTED: every stated list must pass. ANY_LISTED: residence or citizenship is enough. */
  countryMatch: 'ALL_LISTED' | 'ANY_LISTED'
}

export interface CountryFacts {
  residence?: string | null
  citizenship?: string | null
}

export interface CountryResult {
  verdict: CountryVerdict
  code: string
}

const up = (c: string | null | undefined) => (c ? c.toUpperCase() : null)
const has = (list: string[] | null, c: string) => !!list?.some((x) => x.toUpperCase() === c)

/** One list against one fact. "skip" means this side gives no information either way. */
function side(list: string[] | null, fact: string | null, statedRequired: boolean): CountryVerdict | 'SKIP' {
  if (list === null) return statedRequired ? 'UNKNOWN' : 'SKIP'
  if (list.some((c) => c.toUpperCase() === 'ALL')) return 'PASS'
  if (!fact) return 'UNKNOWN'
  return has(list, fact) ? 'PASS' : 'FAIL'
}

export function evaluateCountry(rules: CountryRules, facts: CountryFacts): CountryResult {
  const residence = up(facts.residence)
  const citizenship = up(facts.citizenship)

  // Exclusions always win, including over ["ALL"].
  if (residence && has(rules.excludedCountries, residence)) return { verdict: 'FAIL', code: 'RESIDENCE_EXCLUDED' }
  if (citizenship && has(rules.excludedCitizenship, citizenship)) return { verdict: 'FAIL', code: 'CITIZENSHIP_EXCLUDED' }

  // An exclusion we cannot rule out blocks a PASS: without the fact we cannot know
  // the user is not excluded. (Found by the property test "removing a fact never
  // moves the verdict toward PASS".)
  const exclusionUnresolved =
    (!residence && !!rules.excludedCountries?.length) || (!citizenship && !!rules.excludedCitizenship?.length)
  const pass = (code: string): CountryResult =>
    exclusionUnresolved ? { verdict: 'UNKNOWN', code: 'EXCLUSION_UNCHECKED' } : { verdict: 'PASS', code }

  // A missing residence list is "not stated" (unknown). A missing citizenship list
  // means there is no citizenship rule, so it does not affect the result.
  const res = side(rules.eligibleCountries, residence, true)
  const cit = side(rules.eligibleCitizenship, citizenship, false)

  if (rules.countryMatch === 'ANY_LISTED') {
    if (res === 'PASS' || cit === 'PASS') return pass('ANY_LISTED_PASS')
    if (res === 'FAIL' && cit === 'FAIL') return { verdict: 'FAIL', code: 'NEITHER_LISTED' }
    return { verdict: 'UNKNOWN', code: 'ANY_LISTED_INCOMPLETE' }
  }

  const sides = [res, cit].filter((v): v is CountryVerdict => v !== 'SKIP')
  if (sides.includes('FAIL')) return { verdict: 'FAIL', code: res === 'FAIL' ? 'RESIDENCE_NOT_LISTED' : 'CITIZENSHIP_NOT_LISTED' }
  if (sides.includes('UNKNOWN') || sides.length === 0) {
    return { verdict: 'UNKNOWN', code: rules.eligibleCountries === null ? 'COUNTRIES_NOT_STATED' : 'PROFILE_COUNTRY_MISSING' }
  }
  return pass('LISTED')
}
