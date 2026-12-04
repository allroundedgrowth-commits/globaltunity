import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ExternalLink, Globe, FileSearch } from 'lucide-react'
import { getOpportunityBySlug, getUserSavedOpportunityIds } from '@/lib/db/opportunities'
import { getProfile } from '@/lib/db/profile'
import { auth } from '@/lib/auth'
import { Badge } from '@/components/ui/Badge'
import { buttonClass } from '@/components/ui/button-styles'
import { SaveButton } from '@/components/opportunities/SaveButton'
import { CycleBadge, VerificationBadge, verificationHelp } from '@/components/opportunities/badges'
import { LocalDateTime } from '@/components/opportunities/LocalDateTime'
import { MatchScore } from '@/components/opportunities/MatchScore'
import { AssistantChat } from '@/components/opportunities/AssistantChat'
import { ViewRecorder } from '@/components/opportunities/ViewRecorder'
import { ReportForm } from '@/components/opportunities/ReportForm'
import { StartApplicationButton } from '@/components/applications/StartApplicationButton'
import { findApplicationFor } from '@/lib/db/applications'
import { calculateMatch } from '@/lib/matching/engine'
import { formatCurrency } from '@/lib/utils/format'
import { UsdEquivalent } from '@/components/opportunities/UsdEquivalent'
import { postedBy } from '@/lib/services/organizations'
import { activeCampaignForOpportunity } from '@/lib/services/campaigns'
import { getCountryName } from '@/lib/utils/countries'
import { EDUCATION_LEVEL_LABELS, FUNDING_TYPE_LABELS, VERIFICATION_LABELS, type OpportunityWithCategory } from '@/types'

interface Props {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props) {
  const opp = await getOpportunityBySlug((await params).slug)
  return opp ? { title: opp.title, description: opp.shortDescription } : { title: 'Not found' }
}

const NOT_STATED = <span className="text-surface-400">Not stated</span>

function countries(list: string[] | null, max = 12) {
  if (!list) return NOT_STATED
  if (list.includes('ALL')) return 'All countries'
  const names = list.map(getCountryName).sort()
  return names.length > max ? `${names.slice(0, max).join(', ')} and ${names.length - max} more` : names.join(', ')
}

function education(o: OpportunityWithCategory) {
  const { minEducationLevel: min, maxEducationLevel: max } = o
  if (!min && !max) return NOT_STATED
  if (min && max) return `${EDUCATION_LEVEL_LABELS[min]} to ${EDUCATION_LEVEL_LABELS[max]}`
  return min ? `${EDUCATION_LEVEL_LABELS[min]} or above` : `Up to ${EDUCATION_LEVEL_LABELS[max!]}`
}

function age(o: OpportunityWithCategory) {
  if (o.minAge == null && o.maxAge == null) return NOT_STATED
  if (o.minAge != null && o.maxAge != null) return `${o.minAge} to ${o.maxAge}`
  return o.minAge != null ? `${o.minAge} or older` : `Up to ${o.maxAge}`
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-1 border-b border-surface-100 last:border-0">
      <dt className="text-sm text-surface-500">{label}</dt>
      <dd className="text-sm text-surface-800 sm:col-span-2">{children}</dd>
    </div>
  )
}

function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-brand-600 hover:underline break-all inline-flex items-center gap-1">
      {children} <ExternalLink size={12} aria-hidden />
    </a>
  )
}

export default async function OpportunityDetailPage({ params }: Props) {
  const { slug } = await params
  const [o, session] = await Promise.all([getOpportunityBySlug(slug), auth()])
  if (!o || o.status === 'DRAFT' || o.status === 'ARCHIVED') notFound()
  const [org, campaign] = await Promise.all([postedBy(o.id), activeCampaignForOpportunity(o.id)])

  const userId = session?.user?.id
  const [profile, savedIds, existingApp] = userId
    ? await Promise.all([getProfile(userId), getUserSavedOpportunityIds(userId), findApplicationFor(userId, o.id)])
    : [null, [], null]
  const tz = profile?.timeZone ?? undefined
  const match = profile ? calculateMatch(o, profile, new Date()) : null
  const closed = o.status === 'EXPIRED' || (o.closingDate !== null && o.closingDate < new Date())
  const funding = o.fundingType === 'UNKNOWN' ? null : FUNDING_TYPE_LABELS[o.fundingType]

  return (
    <div className="min-h-screen bg-surface-50">
      <div className="container-page py-8">
        <nav className="flex items-center gap-2 text-sm text-surface-500 mb-6" aria-label="Breadcrumb">
          <Link href="/opportunities" className="hover:text-brand-600 flex items-center gap-1.5"><ArrowLeft size={14} aria-hidden /> Opportunities</Link>
          <span aria-hidden>/</span>
          <Link href={`/opportunities?category=${o.category.slug}`} className="hover:text-brand-600">{o.category.name}</Link>
        </nav>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-5">
            <header className="card p-6">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="text-xs text-surface-500">{o.category.icon} {o.category.name}</span>
                <VerificationBadge status={o.verificationStatus} />
                <CycleBadge cycle={o.applicationCycle} />
              </div>
              <h1 className="text-2xl font-bold text-surface-900 leading-tight">{o.title}</h1>
              <p className="text-surface-500 text-sm mt-1">
                {o.providerName}
                {o.providerUrl && <> · <ExtLink href={o.providerUrl}>Provider website</ExtLink></>}
              </p>
              <p className="text-surface-700 mt-4">{o.shortDescription}</p>
            </header>

            {closed ? (
              <div role="note" className="rounded-lg border border-surface-200 bg-surface-100 px-4 py-3 text-sm text-surface-700">
                <strong>This deadline has passed.</strong> The listing is kept for reference.
              </div>
            ) : o.verificationStatus !== 'VERIFIED' && (
              <div role="note" className="rounded-lg border border-warning-100 bg-warning-50 px-4 py-3 text-sm text-surface-700">
                <strong>{o.verificationStatus === 'PENDING' ? 'Awaiting review.' : 'Not yet verified.'}</strong>{' '}
                {verificationHelp(o.verificationStatus)}
              </div>
            )}

            <section className="card p-6">
              <h2 className="font-semibold text-surface-900 mb-3">About this opportunity</h2>
              <div className="text-sm text-surface-700 leading-relaxed whitespace-pre-line">{o.fullDescription}</div>
              {o.benefits && <p className="text-sm text-surface-700 mt-4"><strong>Benefits:</strong> {o.benefits}</p>}
            </section>

            <section className="card p-6">
              <h2 className="font-semibold text-surface-900 mb-2">Eligibility</h2>
              <dl>
                <Row label="Country of residence">{countries(o.eligibleCountries)}</Row>
                <Row label="Citizenship">
                  {o.eligibleCitizenship
                    ? countries(o.eligibleCitizenship)
                    : o.excludedCitizenship?.length ? 'Any, except the citizenships listed below' : 'No citizenship rule stated'}
                </Row>
                {o.countryMatch === 'ANY_LISTED' && <Row label="Country rule">Residence <em>or</em> citizenship in the list is enough</Row>}
                {o.excludedCountries?.length ? <Row label="Residents not eligible">{countries(o.excludedCountries)}</Row> : null}
                {o.excludedCitizenship?.length ? <Row label="Citizens not eligible">{countries(o.excludedCitizenship)}</Row> : null}
                <Row label="Education">{education(o)}</Row>
                <Row label="Academic field">{o.requiredFields?.length ? o.requiredFields.join(', ') : NOT_STATED}</Row>
                <Row label="Age">{age(o)}</Row>
                <Row label="Work experience">{o.minExperience != null ? `${o.minExperience}+ years` : NOT_STATED}</Row>
                <Row label="Minimum grade">{o.gpaRequirement != null ? String(o.gpaRequirement) : NOT_STATED}</Row>
                <Row label="Skills">{o.requiredSkills?.length ? o.requiredSkills.join(', ') : NOT_STATED}</Row>
                {o.otherRequirements && <Row label="Other conditions">{o.otherRequirements}</Row>}
              </dl>
              {o.eligibilityNotes && <p className="mt-4 text-sm text-surface-700 bg-surface-50 rounded-lg p-3">{o.eligibilityNotes}</p>}
            </section>

            <section className="card p-6">
              <h2 className="font-semibold text-surface-900 mb-2">Funding and application</h2>
              <dl>
                <Row label="Funding">{funding ?? NOT_STATED}{o.fundingAmount ? ` · ${formatCurrency(o.fundingAmount, o.fundingCurrency)}` : ''}{o.fundingAmount ? <UsdEquivalent amount={o.fundingAmount} currency={o.fundingCurrency} showSource /> : null}</Row>
                {o.fundingDetails && <Row label="Funding details">{o.fundingDetails}</Row>}
                <Row label="Format">{[o.isRemote && 'Remote', o.isInPerson && 'In person'].filter(Boolean).join(' and ')}</Row>
                <Row label="Opens">{o.openingDate ? <LocalDateTime iso={o.openingDate.toISOString()} timeZone={tz} /> : NOT_STATED}</Row>
                <Row label="Closes">
                  {o.closingDate ? (
                    <>
                      <LocalDateTime iso={o.closingDate.toISOString()} timeZone={tz} relative />
                      {o.timeZone && (
                        <span className="block text-xs text-surface-500 mt-0.5">
                          Provider time: <LocalDateTime iso={o.closingDate.toISOString()} timeZone={o.timeZone} /> ({o.timeZone})
                        </span>
                      )}
                    </>
                  ) : NOT_STATED}
                </Row>
                <Row label="What to submit">{o.applicationRequirements ?? NOT_STATED}</Row>
              </dl>
            </section>

            {session && <AssistantChat opportunityId={o.id} verificationLabel={VERIFICATION_LABELS[o.verificationStatus]} />}

            <section className="card p-6">
              <h2 className="font-semibold text-surface-900 mb-2 flex items-center gap-2"><FileSearch size={16} aria-hidden /> Where this information comes from</h2>
              <dl>
                <Row label="Source">{o.sourceUrl ? <ExtLink href={o.sourceUrl}>{o.sourceOrg ?? 'Official source'}</ExtLink> : NOT_STATED}</Row>
                <Row label="Last checked">{o.sourceCheckedAt ? <LocalDateTime iso={o.sourceCheckedAt.toISOString()} withTime={false} timeZone="UTC" /> : 'Never'}</Row>
                <Row label="Verified by admin">{o.lastVerifiedAt ? <LocalDateTime iso={o.lastVerifiedAt.toISOString()} withTime={false} /> : 'No'}</Row>
              </dl>
              {o.sourceNotes && <p className="mt-3 text-xs text-surface-600 leading-relaxed">{o.sourceNotes}</p>}
              <div className="mt-4 pt-3 border-t border-surface-100">
                {session ? <ReportForm opportunityId={o.id} /> : <p className="text-xs text-surface-500"><Link href="/auth/login" className="text-brand-600 hover:underline">Sign in</Link> to report incorrect information.</p>}
              </div>
            </section>
          </div>

          <aside className="space-y-5">
            <div className="card p-5 space-y-3">
              {campaign && (
                <div className="rounded-lg border border-brand-200 bg-brand-50 p-3">
                  <p className="text-sm font-semibold text-brand-800">Apply through Globetunity</p>
                  <p className="mt-1 text-xs text-surface-600">{campaign.organization.name} is accepting applications here until {campaign.closesAt.toISOString().slice(0, 10)}.</p>
                  <Link href={`/opportunities/${o.slug}/apply`} className={buttonClass({ size: 'sm' }, 'mt-3 w-full')}>Start provider application</Link>
                </div>
              )}
              <a href={o.applicationUrl} target="_blank" rel="noopener noreferrer" className={buttonClass({}, 'w-full')}>
                Go to official application <ExternalLink size={14} aria-hidden />
              </a>
              {o.officialUrl && o.officialUrl !== o.applicationUrl && (
                <a href={o.officialUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-1.5 text-xs text-surface-500 hover:text-brand-600">
                  <Globe size={12} aria-hidden /> Official programme page
                </a>
              )}
              {session ? (
                <>
                  <SaveButton opportunityId={o.id} initialSaved={savedIds.includes(o.id)} />
                  {!closed && <StartApplicationButton opportunityId={o.id} existingId={existingApp?.id ?? null} />}
                  <ViewRecorder opportunityId={o.id} />
                </>
              ) : (
                <Link href="/auth/register" className={buttonClass({ variant: 'secondary' }, 'w-full')}>Save for later</Link>
              )}
            </div>

            {match ? (
              <>
                <MatchScore match={match} />
                {match.factors.some((factor) => factor.verdict === 'UNKNOWN' && factor.confirmationSource === 'PROFILE') && (
                  <Link href="/profile" className={buttonClass({ variant: 'secondary', size: 'sm' }, 'w-full')}>Complete my profile and recalculate</Link>
                )}
              </>
            ) : (
              <div className="card p-5">
                <h2 className="font-semibold text-surface-900 mb-2">See if you qualify</h2>
                <p className="text-sm text-surface-600 mb-4">Create a free profile to get a match score with the reasons behind it.</p>
                <Link href="/auth/register" className={buttonClass({}, 'w-full')}>Create my profile</Link>
              </div>
            )}

            <div className="card p-5 text-sm space-y-2">
              <Badge variant="neutral" size="sm">{o.category.name}</Badge>
              <p className="text-surface-600">Provider: <span className="text-surface-800">{o.providerName}</span></p>
              {org && (
                <p className="text-surface-600">Posted by{' '}
                  <Link href={`/organizations/${org.slug}`} className="text-brand-600 hover:underline">{org.name}</Link>
                  {org.verifiedAt ? ' (verified organisation)' : ' (organisation not verified)'}
                </p>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
