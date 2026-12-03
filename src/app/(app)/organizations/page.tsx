import Link from 'next/link'
import { pageSession } from '@/lib/auth/guards'
import { myOrganizations } from '@/lib/services/organizations'
import { OrgDetailsForm } from '@/components/organizations/OrgForms'

export const metadata = { title: 'My organisations' }
export const dynamic = 'force-dynamic'

export default async function MyOrganizationsPage() {
  const session = await pageSession()
  const mine = await myOrganizations(session.user.id)
  return (
    <div className="container-page py-8 max-w-2xl">
      <h1 className="text-2xl font-bold text-surface-900 mb-1">My organisations</h1>
      <p className="text-sm text-surface-500 mb-6">Universities, foundations and companies can have a page on Globetunity and submit their programmes. Every listing is still reviewed by an administrator before it is published.</p>
      {mine.length > 0 && (
        <ul className="card divide-y divide-surface-100 mb-6" aria-label="Your organisations">
          {mine.map((m) => (
            <li key={m.organization.id} className="flex items-center gap-3 p-4 text-sm">
              <Link href={`/organizations/${m.organization.slug}/manage`} className="flex-1 font-medium text-brand-700 hover:underline">{m.organization.name}</Link>
              <span className="text-xs text-surface-500">{m.role === 'OWNER' ? 'Owner' : 'Member'} · {m.organization.verifiedAt ? 'Verified' : 'Not verified yet'}</span>
            </li>
          ))}
        </ul>
      )}
      <section className="card p-6" aria-labelledby="new-org">
        <h2 id="new-org" className="text-lg font-semibold text-surface-900 mb-3">Create an organisation</h2>
        <OrgDetailsForm />
      </section>
    </div>
  )
}
