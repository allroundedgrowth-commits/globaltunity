import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ExternalLink, Calendar, MapPin, ArrowLeft, Globe, GraduationCap, Clock, Shield, Bookmark } from 'lucide-react'
import { getOpportunityBySlug } from '@/lib/db/opportunities'
import { getUserSavedOpportunityIds } from '@/lib/db/opportunities'
import { auth } from '@/lib/auth'
import prisma from '@/lib/db/client'
import { Badge } from '@/components/ui/Badge'
import { SaveButton } from '@/components/opportunities/SaveButton'
import { formatDate, formatDeadline, formatCurrency, isDeadlineSoon, isDeadlinePassed } from '@/lib/utils/format'
import { getCountryName } from '@/lib/utils/countries'
import type { UserProfileData } from '@/types'
import { EDUCATION_LEVEL_LABELS, FUNDING_TYPE_LABELS } from '@/types'

interface Props {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const opp = await getOpportunityBySlug(slug)
  if (!opp) return { title: 'Not Found' }
  return {
    title: opp.title,
    description: opp.shortDescription,
  }
}

function parseProfileFromDb(raw: any): UserProfileData {
  const parseJson = (val: any): string[] => {
    if (!val) return []
    try { return JSON.parse(val) } catch { return [] }
  }
  return {
    ...raw,
    researchInterests: parseJson(raw.researchInterests),
    skills: parseJson(raw.skills),
    careerInterests: parseJson(raw.careerInterests),
    projectInterests: parseJson(raw.projectInterests),
    preferredCategories: parseJson(raw.preferredCategories),
    preferredCountries: parseJson(raw.preferredCountries),
  }
}

export default async function OpportunityDetailPage({ params }: Props) {
  const { slug } = await params
  const [opportunity, session] = await Promise.all([
    getOpportunityBySlug(slug),
    auth(),
  ])

  if (!opportunity || opportunity.status === 'DRAFT') {
    notFound()
  }

  const userId = (session?.user as any)?.id

  // Load user profile and saved status
  let profile: UserProfileData | null = null
  let isSaved = false

  if (userId) {
    const [rawProfile, savedIds] = await Promise.all([
      prisma.userProfile.findUnique({ where: { userId } }),
      getUserSavedOpportunityIds(userId),
    ])
    if (rawProfile) profile = parseProfileFromDb(rawProfile)
    isSaved = savedIds.includes(opportunity.id)
  }

  // Match scoring is disabled until the Phase 3 engine replaces the draft (spec 07).
  void profile

  const deadlineSoon = isDeadlineSoon(opportunity.closingDate)
  const deadlinePassed = isDeadlinePassed(opportunity.closingDate)

  const fundingLabel = FUNDING_TYPE_LABELS[opportunity.fundingType] || opportunity.fundingType

  return (
    <div className="min-h-screen bg-surface-50">
      <div className="container-page py-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-surface-500 mb-6">
          <Link href="/opportunities" className="hover:text-brand-600 flex items-center gap-1.5">
            <ArrowLeft size={14} /> Opportunities
          </Link>
          <span>/</span>
          <Link href={`/opportunities?category=${opportunity.category.slug}`} className="hover:text-brand-600">
            {opportunity.category.name}
          </Link>
          <span>/</span>
          <span className="text-surface-700 truncate max-w-xs">{opportunity.title}</span>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Main content */}
          <div className="lg:col-span-2 space-y-5">
            {/* Header card */}
            <div className="card p-6">
              <div className="flex items-start gap-4 mb-4">
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
                  style={{ backgroundColor: opportunity.category.color + '15' }}
                >
                  {opportunity.category.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-xs text-surface-500">{opportunity.category.name}</span>
                    {opportunity.verificationStatus === 'VERIFIED' && (
                      <Badge variant="success" size="sm">
                        <Shield size={10} /> Verified
                      </Badge>
                    )}
                  </div>
                  <h1 className="text-xl font-bold text-surface-900 leading-tight">
                    {opportunity.title}
                  </h1>
                  <p className="text-surface-500 text-sm mt-0.5">
                    by {opportunity.providerName}
                    {opportunity.providerUrl && (
                      <a href={opportunity.providerUrl} target="_blank" rel="noopener noreferrer" className="ml-1 text-brand-600 hover:text-brand-700">
                        <ExternalLink size={11} className="inline" />
                      </a>
                    )}
                  </p>
                </div>
              </div>

              {/* Quick badges */}
              <div className="flex flex-wrap gap-2 mb-4">
                <Badge variant={opportunity.isFullyFunded ? 'success' : 'neutral'}>
                  {fundingLabel}
                  {opportunity.fundingAmount && ` · ${formatCurrency(opportunity.fundingAmount, opportunity.fundingCurrency)}`}
                </Badge>
                {opportunity.isRemote && <Badge variant="neutral">🌐 Remote</Badge>}
                {opportunity.minEducationLevel && (
                  <Badge variant="neutral">
                    <GraduationCap size={10} /> {EDUCATION_LEVEL_LABELS[opportunity.minEducationLevel] || opportunity.minEducationLevel}
                  </Badge>
                )}
                {deadlineSoon && !deadlinePassed && (
                  <Badge variant="warning">⏰ Closing soon</Badge>
                )}
                {deadlinePassed && (
                  <Badge variant="danger">Deadline passed</Badge>
                )}
              </div>

              {/* Deadline */}
              <div className="flex items-center gap-2 text-sm text-surface-600">
                <Calendar size={14} className="flex-shrink-0" />
                <span className={deadlinePassed ? 'text-danger-600' : deadlineSoon ? 'text-warning-600 font-medium' : ''}>
                  {formatDeadline(opportunity.closingDate)}
                </span>
              </div>
            </div>

            {opportunity.verificationStatus !== 'VERIFIED' && (
              <div role="note" className="rounded-lg border border-warning-100 bg-warning-50 px-4 py-3 text-sm text-surface-700">
                <strong>Not yet verified.</strong> Globetunity has not checked this listing against the official source. Confirm the deadline, eligibility and funding on the official site before applying.
              </div>
            )}

            {/* Description */}
            <div className="card p-6">
              <h2 className="font-semibold text-surface-900 mb-3">About this Opportunity</h2>
              <p className="text-surface-700 leading-relaxed mb-4">{opportunity.shortDescription}</p>
              <div className="text-surface-700 leading-relaxed whitespace-pre-line text-sm">
                {opportunity.fullDescription}
              </div>
            </div>

            {/* Benefits */}
            {opportunity.benefits && (
              <div className="card p-6">
                <h2 className="font-semibold text-surface-900 mb-3">Benefits & Funding</h2>
                <div className="bg-success-50 border border-success-100 rounded-lg p-4">
                  <p className="text-sm text-success-800 leading-relaxed">{opportunity.benefits}</p>
                </div>
              </div>
            )}

            {/* Eligibility requirements */}
            <div className="card p-6">
              <h2 className="font-semibold text-surface-900 mb-4">Eligibility Requirements</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {opportunity.eligibleCountries && opportunity.eligibleCountries.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-surface-500 uppercase tracking-wide mb-2">Eligible Countries</p>
                    {opportunity.eligibleCountries.includes('ALL') ? (
                      <p className="text-sm text-success-700 font-medium">🌍 Open to all countries</p>
                    ) : (
                      <p className="text-sm text-surface-700">
                        {opportunity.eligibleCountries.map(getCountryName).slice(0, 10).join(', ')}
                        {opportunity.eligibleCountries.length > 10 && ` and ${opportunity.eligibleCountries.length - 10} more`}
                      </p>
                    )}
                  </div>
                )}
                {opportunity.excludedCountries && opportunity.excludedCountries.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-surface-500 uppercase tracking-wide mb-2">Not Eligible</p>
                    <p className="text-sm text-danger-600">
                      {opportunity.excludedCountries.map(getCountryName).join(', ')}
                    </p>
                  </div>
                )}
                {opportunity.minEducationLevel && (
                  <div>
                    <p className="text-xs font-medium text-surface-500 uppercase tracking-wide mb-2">Education Required</p>
                    <p className="text-sm text-surface-700">
                      {EDUCATION_LEVEL_LABELS[opportunity.minEducationLevel] || opportunity.minEducationLevel}
                      {opportunity.maxEducationLevel && opportunity.maxEducationLevel !== opportunity.minEducationLevel &&
                        ` to ${EDUCATION_LEVEL_LABELS[opportunity.maxEducationLevel] || opportunity.maxEducationLevel}`}
                    </p>
                  </div>
                )}
                {(opportunity.minAge || opportunity.maxAge) && (
                  <div>
                    <p className="text-xs font-medium text-surface-500 uppercase tracking-wide mb-2">Age Requirement</p>
                    <p className="text-sm text-surface-700">
                      {opportunity.minAge && `${opportunity.minAge}+`}
                      {opportunity.minAge && opportunity.maxAge && ' – '}
                      {opportunity.maxAge && `up to ${opportunity.maxAge}`}
                    </p>
                  </div>
                )}
                {opportunity.minExperience && (
                  <div>
                    <p className="text-xs font-medium text-surface-500 uppercase tracking-wide mb-2">Experience</p>
                    <p className="text-sm text-surface-700">{opportunity.minExperience}+ years</p>
                  </div>
                )}
                {opportunity.gpaRequirement && (
                  <div>
                    <p className="text-xs font-medium text-surface-500 uppercase tracking-wide mb-2">GPA Requirement</p>
                    <p className="text-sm text-surface-700">Minimum {opportunity.gpaRequirement}</p>
                  </div>
                )}
                {opportunity.requiredFields && opportunity.requiredFields.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-surface-500 uppercase tracking-wide mb-2">Academic Fields</p>
                    <p className="text-sm text-surface-700">{opportunity.requiredFields.join(', ')}</p>
                  </div>
                )}
              </div>
              {opportunity.otherRequirements && (
                <div className="mt-4 pt-4 border-t border-surface-100">
                  <p className="text-xs font-medium text-surface-500 uppercase tracking-wide mb-2">Other Requirements</p>
                  <p className="text-sm text-surface-700">{opportunity.otherRequirements}</p>
                </div>
              )}
            </div>

            {/* Application requirements */}
            {opportunity.applicationRequirements && (
              <div className="card p-6">
                <h2 className="font-semibold text-surface-900 mb-3">Application Requirements</h2>
                <p className="text-sm text-surface-700 leading-relaxed">{opportunity.applicationRequirements}</p>
              </div>
            )}

          </div>

          {/* Sidebar */}
          <div className="space-y-5">
            {/* Apply CTA */}
            <div className="card p-5">
              <div className="mb-4">
                <div className="flex items-center gap-2 text-sm text-surface-600 mb-1">
                  <Clock size={14} />
                  <span className={deadlinePassed ? 'text-danger-600 font-medium' : deadlineSoon ? 'text-warning-600 font-medium' : ''}>
                    {opportunity.closingDate ? formatDate(opportunity.closingDate) : 'Open — check official site'}
                  </span>
                </div>
                {opportunity.openingDate && (
                  <p className="text-xs text-surface-400">Opens: {formatDate(opportunity.openingDate)}</p>
                )}
              </div>

              <a
                href={opportunity.applicationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary w-full justify-center mb-3"
              >
                Apply Now <ExternalLink size={14} />
              </a>

              {session && <SaveButton opportunityId={opportunity.id} initialSaved={isSaved} />}

              {!session && (
                <Link href="/auth/register" className="btn-secondary w-full justify-center text-sm block text-center">
                  Save for later
                </Link>
              )}

              {opportunity.officialUrl && (
                <a
                  href={opportunity.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 text-xs text-surface-500 hover:text-brand-600 mt-3"
                >
                  <Globe size={12} /> Official programme website
                </a>
              )}
            </div>

            {/* Match Score: arrives with the Phase 3 engine */}
            {!session ? (
              <div className="card p-5">
                <h3 className="font-semibold text-surface-900 mb-2">Check your eligibility</h3>
                <p className="text-sm text-surface-600 mb-4">Create a free profile. Personal match scores are being rebuilt and will appear here.</p>
                <Link href="/auth/register" className="btn-primary w-full justify-center text-sm">Create profile</Link>
              </div>
            ) : (
              <div className="card p-5">
                <h3 className="font-semibold text-surface-900 mb-2">Your match</h3>
                <p className="text-sm text-surface-600">Personal match scores are being rebuilt and are not shown yet. Compare the eligibility section with your <Link href="/profile" className="text-brand-600 hover:underline">profile</Link> for now.</p>
              </div>
            )}

            {/* Key Details */}
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-surface-900 mb-4">Key Details</h3>
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-xs text-surface-500 uppercase tracking-wide">Provider</dt>
                  <dd className="text-surface-800 font-medium mt-0.5">{opportunity.providerName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-surface-500 uppercase tracking-wide">Category</dt>
                  <dd className="text-surface-800 mt-0.5">{opportunity.category.name}</dd>
                </div>
                <div>
                  <dt className="text-xs text-surface-500 uppercase tracking-wide">Funding</dt>
                  <dd className="text-surface-800 mt-0.5">{fundingLabel}</dd>
                </div>
                {opportunity.timeZone && opportunity.timeZone !== 'UTC' && (
                  <div>
                    <dt className="text-xs text-surface-500 uppercase tracking-wide">Time Zone</dt>
                    <dd className="text-surface-800 mt-0.5">{opportunity.timeZone}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs text-surface-500 uppercase tracking-wide">Verification</dt>
                  <dd className="mt-0.5">
                    <Badge
                      variant={opportunity.verificationStatus === 'VERIFIED' ? 'success' : 'warning'}
                      size="sm"
                    >
                      {opportunity.verificationStatus}
                    </Badge>
                    {opportunity.lastVerifiedAt && (
                      <span className="text-xs text-surface-400 ml-1.5">
                        {formatDate(opportunity.lastVerifiedAt)}
                      </span>
                    )}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
