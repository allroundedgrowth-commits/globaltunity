import Link from 'next/link'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { OpportunityCard } from '@/components/opportunities/OpportunityCard'
import { buttonClass } from '@/components/ui/button-styles'
import { getCategories } from '@/lib/db/opportunities'
import { getProfile } from '@/lib/db/profile'
import { auth } from '@/lib/auth'
import { searchOpportunities } from '@/lib/services/opportunity-search'
import { parseSearchParams, FILTER_KEYS, type RawParams, type SearchParams } from '@/lib/search/params'
import { getCountriesByRegion, getCountryName } from '@/lib/utils/countries'
import { EDUCATION_LEVEL_LABELS, FUNDING_TYPE_LABELS, VERIFICATION_LABELS } from '@/types'
import { getLocale } from '@/lib/locale'
import { messages } from '@/lib/i18n'

export const metadata = {
  title: '{labels.title}',
  description: 'Search scholarships, fellowships, grants, internships and other opportunities by country, education, funding and deadline.',
}

const REGIONS = [...getCountriesByRegion().entries()].sort(([a], [b]) => a.localeCompare(b))

function CountryOptions() {
  return (
    <>
      {REGIONS.map(([region, list]) => (
        <optgroup key={region} label={region}>
          {list.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </optgroup>
      ))}
    </>
  )
}

/** Serialises parsed params back into a query string, optionally changing some keys. */
function href(p: SearchParams, change: Partial<Record<keyof SearchParams, string | number | boolean | undefined>> = {}) {
  const merged: Record<string, unknown> = { ...p, ...change }
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(merged)) if (v !== undefined && v !== false && v !== '') qs.set(k, String(v))
  const s = qs.toString()
  return s ? `/opportunities?${s}` : '/opportunities'
}

function chipLabel(k: (typeof FILTER_KEYS)[number], p: SearchParams, categoryName: (slug: string) => string): string {
  switch (k) {
    case 'q': return `“${p.q}”`
    case 'category': return categoryName(p.category!)
    case 'country': return `Lives in ${getCountryName(p.country!)}`
    case 'citizenship': return `Citizen of ${getCountryName(p.citizenship!)}`
    case 'educationLevel': return EDUCATION_LEVEL_LABELS[p.educationLevel!]
    case 'field': return `Field: ${p.field}`
    case 'fundingType': return FUNDING_TYPE_LABELS[p.fundingType!]
    case 'fullyFunded': return 'Fully funded'
    case 'closesWithin': return `Closes within ${p.closesWithin} days`
    case 'age': return `Age ${p.age}`
    case 'experience': return `${p.experience} yrs experience`
    case 'format': return p.format === 'remote' ? 'Remote' : 'In person'
    case 'verification': return VERIFICATION_LABELS[p.verification!]
    case 'openNow': return 'Open now'
  }
}

const ageFrom = (dob: Date | null) => {
  if (!dob) return undefined
  const now = new Date()
  let a = now.getFullYear() - dob.getFullYear()
  if (now < new Date(now.getFullYear(), dob.getMonth(), dob.getDate())) a--
  return a
}

export default async function OpportunitiesPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const p = parseSearchParams(await searchParams)
  const labels = messages('browse', await getLocale())
  const session = await auth()
  const [categories, profile] = await Promise.all([
    getCategories(),
    session?.user?.id ? getProfile(session.user.id) : Promise.resolve(null),
  ])
  const result = await searchOpportunities(p, profile)
  const categoryName = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? slug
  const active = FILTER_KEYS.filter((k) => p[k] !== undefined)

  const profileHref = profile?.countryOfResidence
    ? href({}, {
        country: profile.countryOfResidence,
        citizenship: profile.countryOfCitizenship ?? undefined,
        educationLevel: profile.educationLevel ?? undefined,
        age: ageFrom(profile.dateOfBirth),
        experience: profile.yearsOfExperience ?? undefined,
        includeUnstated: true,
      })
    : null

  return (
    <div className="min-h-screen bg-surface-50">
      <div className="bg-white border-b border-surface-200">
        <div className="container-page py-8">
          <h1 className="text-2xl font-bold text-surface-900">{labels.title}</h1>
          <p className="text-surface-500 text-sm mt-1" aria-live="polite">
            {result.total} {labels.results}
          </p>
        </div>
      </div>

      <div className="container-page py-8 flex flex-col lg:flex-row gap-6">
        <aside className="w-full lg:w-72 flex-shrink-0" aria-label="Filters">
          <form method="GET" action="/opportunities" className="card p-5 space-y-4">
            <h2 className="text-sm font-semibold text-surface-900 flex items-center gap-2">
              <SlidersHorizontal size={15} aria-hidden /> Filters
            </h2>

            {profileHref && (
              <Link href={profileHref} className={buttonClass({ variant: 'secondary', size: 'sm' }, 'w-full')}>
                Use my profile
              </Link>
            )}

            <div>
              <label htmlFor="q" className="label">{labels.keywords}</label>
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" aria-hidden />
                <input id="q" name="q" type="search" defaultValue={p.q} placeholder="e.g. public health" className="input pl-9" />
              </div>
            </div>

            <div>
              <label htmlFor="category" className="label">{labels.type}</label>
              <select id="category" name="category" defaultValue={p.category ?? ''} className="input">
                <option value="">{labels.allTypes}</option>
                {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
              </select>
            </div>

            <fieldset className="space-y-3">
              <legend className="label">Where you are from</legend>
              <div>
                <label htmlFor="country" className="text-xs text-surface-600">{labels.country}</label>
                <select id="country" name="country" defaultValue={p.country ?? ''} className="input mt-1">
                  <option value="">{labels.any}</option>
                  <CountryOptions />
                </select>
              </div>
              <div>
                <label htmlFor="citizenship" className="text-xs text-surface-600">{labels.citizenship}</label>
                <select id="citizenship" name="citizenship" defaultValue={p.citizenship ?? ''} className="input mt-1">
                  <option value="">{labels.any}</option>
                  <CountryOptions />
                </select>
              </div>
              <label className="flex items-start gap-2 text-sm text-surface-700">
                <input type="checkbox" name="includeUnstated" value="true" defaultChecked={!!p.includeUnstated} className="mt-0.5 rounded border-surface-300" />
                <span>Include listings where eligible countries are not stated</span>
              </label>
            </fieldset>

            <div>
              <label htmlFor="educationLevel" className="label">{labels.education}</label>
              <select id="educationLevel" name="educationLevel" defaultValue={p.educationLevel ?? ''} className="input">
                <option value="">{labels.any}</option>
                {Object.entries(EDUCATION_LEVEL_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>

            <div>
              <label htmlFor="field" className="label">{labels.field}</label>
              <input id="field" name="field" defaultValue={p.field} placeholder="e.g. engineering" className="input" />
            </div>

            <div>
              <label htmlFor="fundingType" className="label">{labels.funding}</label>
              <select id="fundingType" name="fundingType" defaultValue={p.fundingType ?? ''} className="input">
                <option value="">{labels.any}</option>
                {Object.entries(FUNDING_TYPE_LABELS).filter(([v]) => v !== 'UNKNOWN').map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <label className="flex items-center gap-2 text-sm text-surface-700 mt-2">
                <input type="checkbox" name="fullyFunded" value="true" defaultChecked={!!p.fullyFunded} className="rounded border-surface-300" />
                Fully funded only
              </label>
            </div>

            <div>
              <label htmlFor="closesWithin" className="label">{labels.deadline}</label>
              <select id="closesWithin" name="closesWithin" defaultValue={p.closesWithin?.toString() ?? ''} className="input">
                <option value="">Any time</option>
                <option value="7">Closes within 7 days</option>
                <option value="30">Closes within 30 days</option>
                <option value="90">Closes within 90 days</option>
              </select>
              <label className="flex items-center gap-2 text-sm text-surface-700 mt-2">
                <input type="checkbox" name="openNow" value="true" defaultChecked={!!p.openNow} className="rounded border-surface-300" />
                Accepting applications now
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="age" className="label">Your age</label>
                <input id="age" name="age" type="number" min={13} max={110} defaultValue={p.age} className="input" />
              </div>
              <div>
                <label htmlFor="experience" className="label">Years of work</label>
                <input id="experience" name="experience" type="number" min={0} max={60} defaultValue={p.experience} className="input" />
              </div>
            </div>

            <div>
              <label htmlFor="format" className="label">{labels.format}</label>
              <select id="format" name="format" defaultValue={p.format ?? ''} className="input">
                <option value="">{labels.any}</option>
                <option value="remote">Remote</option>
                <option value="in-person">In person</option>
              </select>
            </div>

            <div>
              <label htmlFor="verification" className="label">{labels.checking}</label>
              <select id="verification" name="verification" defaultValue={p.verification ?? ''} className="input">
                <option value="">{labels.any}</option>
                {(['VERIFIED', 'PENDING', 'UNVERIFIED'] as const).map((v) => <option key={v} value={v}>{VERIFICATION_LABELS[v]}</option>)}
              </select>
            </div>

            <div>
              <label htmlFor="sort" className="label">{labels.sort}</label>
              <select id="sort" name="sort" defaultValue={p.sort ?? 'relevance'} className="input">
                <option value="relevance">{profile ? 'Best match for me' : 'Relevance'}</option>
                <option value="deadline">Deadline (soonest)</option>
                <option value="newest">Recently added</option>
              </select>
            </div>

            <button type="submit" className={buttonClass({}, 'w-full')}>{labels.apply}</button>
            {active.length > 0 && (
              <Link href="/opportunities" className="block text-center text-xs text-surface-500 hover:text-surface-700">{labels.clear}</Link>
            )}
          </form>
        </aside>

        <section className="flex-1 min-w-0" aria-label="Results">
          {active.length > 0 && (
            <ul className="flex flex-wrap gap-2 mb-4" aria-label="Active filters">
              {active.map((k) => (
                <li key={k}>
                  <Link href={href(p, { [k]: undefined, page: undefined })} className="inline-flex items-center gap-1 rounded-full bg-white border border-surface-200 px-3 py-1 text-xs text-surface-700 hover:border-surface-300">
                    {chipLabel(k, p, categoryName)}
                    <X size={12} aria-label="Remove filter" />
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {!session && (
            <p className="mb-4 rounded-lg border border-brand-100 bg-brand-50 px-4 py-3 text-sm text-brand-700">
              <Link href="/auth/register" className="font-semibold hover:underline">Create a free profile</Link> to filter by your own details in one click.
            </p>
          )}

          {result.items.length === 0 ? (
            <div className="card p-12 text-center">
              <h2 className="font-semibold text-surface-900 mb-2">{labels.noResults}</h2>
              <p className="text-sm text-surface-500 mb-4">
                {p.country || p.citizenship
                  ? 'Many listings do not state which countries are eligible. Try including them, or remove a filter.'
                  : 'Try removing a filter or using fewer keywords.'}
              </p>
              {(p.country || p.citizenship) && !p.includeUnstated && (
                <Link href={href(p, { includeUnstated: true, page: undefined })} className={buttonClass({ variant: 'secondary', size: 'sm' })}>
                  Include listings without country rules
                </Link>
              )}
            </div>
          ) : (
            <>
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {result.items.map((o) => (
                  <OpportunityCard key={o.id} opportunity={o} timeZone={profile?.timeZone ?? undefined} />
                ))}
              </div>

              {result.totalPages > 1 && (
                <nav className="flex justify-center gap-2 mt-8" aria-label="Pages">
                  {Array.from({ length: result.totalPages }, (_, i) => i + 1).map((n) => (
                    <Link key={n} href={href(p, { page: n })} aria-current={n === result.page ? 'page' : undefined}
                      className={`w-9 h-9 flex items-center justify-center rounded-lg text-sm font-medium ${n === result.page ? 'bg-brand-600 text-white' : 'bg-white border border-surface-200 text-surface-700 hover:bg-surface-50'}`}>
                      {n}
                    </Link>
                  ))}
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  )
}
