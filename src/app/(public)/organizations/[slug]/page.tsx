import Link from 'next/link'
import { notFound } from 'next/navigation'
import { BadgeCheck, ExternalLink } from 'lucide-react'
import { publicOrganization } from '@/lib/services/organizations'
import { VerificationBadge } from '@/components/opportunities/badges'
import type { VerificationStatus } from '@/types'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const org = await publicOrganization((await params).slug)
  if (!org) return { title: 'Organisation not found' }
  // Unverified pages stay out of search engines, so the feature can't be used for spam pages.
  return { title: org.name, description: org.description?.slice(0, 160) ?? `${org.name} on Globetunity`, robots: org.verifiedAt ? undefined : { index: false, follow: false } }
}

export default async function OrganizationPage({ params }: { params: Promise<{ slug: string }> }) {
  const org = await publicOrganization((await params).slug)
  if (!org) notFound()
  return (
    <div className="container-page py-10 max-w-3xl">
      <h1 className="text-3xl font-bold text-surface-900 flex items-center gap-2">
        {org.name}
        {org.verifiedAt && <BadgeCheck className="text-brand-600" size={26} aria-label="Verified organisation" />}
      </h1>
      <p className="text-sm text-surface-600 mt-2">
        {org.verifiedAt ? 'Verified by Globetunity.' : 'Not verified by Globetunity. Check details on the organisation’s own website.'}
      </p>
      <a href={org.website} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-sm text-brand-600 hover:underline mt-2">
        {new URL(org.website).hostname} <ExternalLink size={12} aria-hidden />
      </a>
      {org.description && <p className="mt-6 text-surface-700 whitespace-pre-line">{org.description}</p>}
      <h2 className="text-xl font-semibold text-surface-900 mt-10 mb-3">Opportunities</h2>
      {org.opportunities.length === 0 ? <p className="text-sm text-surface-600">No published listings yet.</p> : (
        <ul className="card divide-y divide-surface-100">
          {org.opportunities.map((o) => (
            <li key={o.slug} className="p-4 flex flex-wrap items-center gap-3">
              <Link href={`/opportunities/${o.slug}`} className="flex-1 font-medium text-brand-700 hover:underline">{o.title}</Link>
              <VerificationBadge status={o.verificationStatus as VerificationStatus} />
              {o.closingDate && <span className="text-xs text-surface-500">Closes {o.closingDate.toISOString().slice(0, 10)}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
