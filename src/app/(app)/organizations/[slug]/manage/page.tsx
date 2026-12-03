import Link from 'next/link'
import { notFound } from 'next/navigation'
import { pageSession } from '@/lib/auth/guards'
import { manageOrganization } from '@/lib/services/organizations'
import { DeleteOrganization, MemberControls, OrgDetailsForm } from '@/components/organizations/OrgForms'
import { buttonClass } from '@/components/ui/button-styles'

export const metadata = { title: 'Manage organisation' }
export const dynamic = 'force-dynamic'

const STATUS: Record<string, string> = { OPEN: 'Waiting for review', APPROVED: 'Published', REJECTED: 'Not published' }

export default async function ManageOrganizationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const session = await pageSession()
  const data = await manageOrganization(session.user.id, slug)
  if (!data) notFound()
  const { org, role } = data
  const isOwner = role === 'OWNER'
  return (
    <div className="container-page py-8 max-w-3xl space-y-6">
      <div>
        <Link href="/organizations" className="text-sm text-surface-500 hover:text-brand-600">My organisations</Link>
        <h1 className="text-2xl font-bold text-surface-900 mt-1">{org.name}</h1>
        <p className="text-sm text-surface-600 mt-1">
          {org.verifiedAt ? 'Verified by Globetunity.' : 'Not verified yet. An administrator checks that the organisation is real before its page is marked verified.'}{' '}
          <Link href={`/organizations/${org.slug}`} className="text-brand-600 hover:underline">View public page</Link>
        </p>
        <Link href={`/submit?org=${org.slug}`} className={buttonClass({}, 'mt-4')}>Submit a listing for {org.name}</Link>
      </div>

      <section className="card p-6" aria-labelledby="org-subs">
        <h2 id="org-subs" className="text-lg font-semibold text-surface-900 mb-3">Submitted listings</h2>
        {org.submissions.length === 0 ? <p className="text-sm text-surface-600">None yet.</p> : (
          <ul className="divide-y divide-surface-100 text-sm">
            {org.submissions.map((s) => (
              <li key={s.id} className="py-2">
                <div className="flex justify-between gap-3"><span className="font-medium text-surface-900">{s.title}</span><span className="text-xs text-surface-500">{STATUS[s.status] ?? s.status}</span></div>
                {s.reviewNote && s.status !== 'OPEN' && <p className="text-xs text-surface-600 mt-1">Reviewer: {s.reviewNote}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {isOwner && (
        <section className="card p-6" aria-labelledby="org-details">
          <h2 id="org-details" className="text-lg font-semibold text-surface-900 mb-3">Details</h2>
          <OrgDetailsForm id={org.id} initial={{ name: org.name, website: org.website, description: org.description ?? '' }} />
        </section>
      )}

      <section className="card p-6" aria-labelledby="org-members">
        <h2 id="org-members" className="text-lg font-semibold text-surface-900 mb-3">Members</h2>
        <MemberControls orgId={org.id} isOwner={isOwner} myId={session.user.id}
          members={org.members.map((m) => ({ userId: m.userId, role: m.role, name: m.user.name, email: m.user.email }))} />
      </section>

      {isOwner && (
        <section className="card p-6" aria-labelledby="org-delete">
          <h2 id="org-delete" className="text-lg font-semibold text-surface-900 mb-3">Delete organisation</h2>
          <DeleteOrganization orgId={org.id} name={org.name} />
        </section>
      )}
    </div>
  )
}
