// Answers built only from stored fields and the engine result, used when no model is
// configured or the model fails. Nothing here is generated; everything is quoted.

import { getCountryName } from '@/lib/utils/countries'
import { FUNDING_TYPE_LABELS, MATCH_CATEGORY_LABELS, type MatchResult, type OpportunityWithCategory } from '@/types'

type Intent = 'eligibility' | 'documents' | 'funding' | 'deadline' | 'countries' | 'apply' | 'other'

const KEYWORDS: [Intent, RegExp][] = [
  ['eligibility', /eligib|qualif|can i apply|am i|match|why/i],
  ['countries', /countr|nationalit|citizen|where/i],
  ['documents', /document|submit|need|requirement|essay|reference|cv|transcript/i],
  ['funding', /fund|money|stipend|paid|cost|fee|scholarship amount|cover/i],
  ['deadline', /deadline|when|close|date|open/i],
  ['apply', /apply|application|prepare|improve|tip/i],
]

export const intentOf = (q: string): Intent => KEYWORDS.find(([, re]) => re.test(q))?.[0] ?? 'other'

const list = (l: string[]) => l.map((x) => `- ${x}`).join('\n')

export function fallbackAnswer(question: string, o: OpportunityWithCategory, m: MatchResult | null): string {
  const stated = (x: string | null | undefined, label: string) => (x ? `${label}: ${x}` : `${label} is not stated. Check the official page: ${o.applicationUrl}`)

  switch (intentOf(question)) {
    case 'eligibility':
      if (!m) return 'Create a profile to get an eligibility assessment. Until then, compare the eligibility section on this page with your situation.'
      return [
        `Assessment: ${MATCH_CATEGORY_LABELS[m.category]} (score ${m.score}/100).`,
        m.whyMatch.length ? `Why you match:\n${list(m.whyMatch)}` : '',
        m.needsConfirmation.length ? `Needs confirmation:\n${list(m.needsConfirmation)}` : '',
        m.whyNotQualify.length ? `Why you may not qualify:\n${list(m.whyNotQualify)}` : '',
      ].filter(Boolean).join('\n\n')
    case 'countries': {
      const c = o.eligibleCountries
      const main = c === null ? 'The provider does not state which countries are eligible.' : c.includes('ALL') ? 'Open to all countries of residence.' : `Eligible countries: ${c.map(getCountryName).join(', ')}.`
      const ex = [...(o.excludedCountries ?? []).map((x) => `residents of ${getCountryName(x)}`), ...(o.excludedCitizenship ?? []).map((x) => `${getCountryName(x)} citizens`)]
      return [main, ex.length ? `Not eligible: ${ex.join(', ')}.` : '', o.eligibilityNotes ?? ''].filter(Boolean).join(' ')
    }
    case 'documents':
      return stated(o.applicationRequirements, 'What to submit')
    case 'funding':
      return [
        o.fundingType === 'UNKNOWN' ? 'Funding is not stated.' : `Funding: ${FUNDING_TYPE_LABELS[o.fundingType]}${o.fundingAmount ? `, ${o.fundingAmount} ${o.fundingCurrency}` : ''}.`,
        o.fundingDetails ?? '',
      ].filter(Boolean).join(' ')
    case 'deadline':
      return o.closingDate
        ? `The closing date is ${o.closingDate.toISOString().slice(0, 16).replace('T', ' ')} UTC${o.timeZone ? ` (provider time zone: ${o.timeZone})` : ''}. The page shows it in your own time zone.`
        : `No closing date is stated. Application round: ${o.applicationCycle.toLowerCase()}. Check ${o.applicationUrl}.`
    case 'apply':
      return [`Apply on the official site: ${o.applicationUrl}`, stated(o.applicationRequirements, 'What to submit'), 'You can track this application from your dashboard.'].join('\n')
    default:
      return 'I can answer from this listing about eligibility, eligible countries, what to submit, funding and the deadline.'
  }
}
