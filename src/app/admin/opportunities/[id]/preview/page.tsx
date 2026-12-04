import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ExternalLink, Eye } from 'lucide-react'
import { auth } from '@/lib/auth'
import { getProfile } from '@/lib/db/profile'
import { getOpportunityForAdmin } from '@/lib/services/admin'
import { calculateMatch } from '@/lib/matching/engine'
import { MatchScore } from '@/components/opportunities/MatchScore'
import { VerificationBadge, CycleBadge } from '@/components/opportunities/badges'
import { Badge } from '@/components/ui/Badge'
import { buttonClass } from '@/components/ui/button-styles'
import { EDUCATION_LEVEL_LABELS, FUNDING_TYPE_LABELS } from '@/types'
import { getCountryName } from '@/lib/utils/countries'

export const metadata = { title: 'Admin · Applicant preview' }

const list = (values: string[] | null) => values?.includes('ALL') ? 'All countries' : values?.map(getCountryName).join(', ') || 'Not stated'

export default async function ApplicantPreview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [opportunity, session] = await Promise.all([getOpportunityForAdmin(id), auth()])
  if (!opportunity) notFound()
  const profile = session?.user?.id ? await getProfile(session.user.id) : null
  const match = profile ? calculateMatch(opportunity, profile, new Date()) : null

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-100 bg-brand-50 p-4">
        <div><p className="flex items-center gap-2 font-semibold text-brand-800"><Eye size={18} aria-hidden /> Applicant preview</p><p className="text-sm text-surface-700">Private preview. It does not record a view, save the listing, or start an application.</p></div>
        <div className="flex gap-2"><Link href={`/admin/opportunities/${id}`} className={buttonClass({ variant: 'secondary', size: 'sm' })}><ArrowLeft size={14} aria-hidden /> Back to editor</Link>{opportunity.status === 'ACTIVE' && <Link href={`/opportunities/${opportunity.slug}`} target="_blank" className={buttonClass({ size: 'sm' })}>Open live page</Link>}</div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <header className="card p-6"><div className="mb-2 flex flex-wrap gap-2"><Badge variant="neutral" size="sm">{opportunity.category.name}</Badge><VerificationBadge status={opportunity.verificationStatus} /><CycleBadge cycle={opportunity.applicationCycle} /><Badge variant="neutral" size="sm">{opportunity.status}</Badge></div><h1 className="text-2xl font-bold text-surface-900">{opportunity.title}</h1><p className="mt-1 text-sm text-surface-500">{opportunity.providerName}</p><p className="mt-4 text-surface-700">{opportunity.shortDescription}</p></header>
          <section className="card p-6"><h2 className="mb-3 font-semibold text-surface-900">About this opportunity</h2><div className="whitespace-pre-line text-sm leading-relaxed text-surface-700">{opportunity.fullDescription}</div>{opportunity.benefits && <p className="mt-4 text-sm text-surface-700"><strong>Benefits:</strong> {opportunity.benefits}</p>}</section>
          <section className="card p-6"><h2 className="mb-3 font-semibold text-surface-900">Eligibility applicants will see</h2><dl className="grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-surface-500">Residence</dt><dd>{list(opportunity.eligibleCountries)}</dd></div><div><dt className="text-surface-500">Citizenship</dt><dd>{list(opportunity.eligibleCitizenship)}</dd></div><div><dt className="text-surface-500">Education</dt><dd>{opportunity.minEducationLevel ? `${EDUCATION_LEVEL_LABELS[opportunity.minEducationLevel]} or above` : 'Not stated'}</dd></div><div><dt className="text-surface-500">Fields</dt><dd>{opportunity.requiredFields?.join(', ') || 'Not stated'}</dd></div><div><dt className="text-surface-500">Age</dt><dd>{opportunity.minAge ?? 'Any'}–{opportunity.maxAge ?? 'Any'}</dd></div><div><dt className="text-surface-500">Experience</dt><dd>{opportunity.minExperience != null ? `${opportunity.minExperience}+ years` : 'Not stated'}</dd></div><div><dt className="text-surface-500">Skills</dt><dd>{opportunity.requiredSkills?.join(', ') || 'Not stated'}</dd></div><div><dt className="text-surface-500">Funding</dt><dd>{FUNDING_TYPE_LABELS[opportunity.fundingType]}</dd></div></dl>{opportunity.otherRequirements && <p className="mt-4 text-sm"><strong>Other requirements:</strong> {opportunity.otherRequirements}</p>}</section>
        </div>
        <aside className="space-y-5"><div className="card p-5"><p className="mb-3 text-sm text-surface-600">Application controls are disabled in preview.</p><a href={opportunity.applicationUrl} target="_blank" rel="noopener noreferrer" className={buttonClass({}, 'w-full')}>Official application <ExternalLink size={14} aria-hidden /></a></div>{match ? <MatchScore match={match} /> : <div className="card p-5 text-sm text-surface-600">This admin account has no applicant profile, so a personalised match cannot be previewed.</div>}</aside>
      </div>
    </div>
  )
}
