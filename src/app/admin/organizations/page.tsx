import Link from 'next/link'
import { listOrganizationsForAdmin } from '@/lib/services/organizations'
import { VerifyOrganizationButton } from '@/components/organizations/OrgForms'

export const metadata = { title: 'Admin · Organisations' }
export const dynamic = 'force-dynamic'

const n = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

export default async function AdminOrganizations() {
  const orgs = await listOrganizationsForAdmin()
  return (
    <>
      <h1 className="text-2xl font-bold text-surface-900 mb-1">Organisations</h1>
      <p className="text-sm text-surface-500 mb-4">Verify an organisation only after checking that it is real and that its website is its own. Changing the name or website removes verification.</p>
      {orgs.length === 0 ? <p className="card p-5 text-sm text-surface-600">No organisations yet.</p> : (
        <ul className="space-y-3">
          {orgs.map((o) => (
            <li key={o.id} className="card p-4 flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[16rem]">
                <Link href={`/organizations/${o.slug}`} className="font-medium text-brand-700 hover:underline">{o.name}</Link>
                <p className="text-xs text-surface-500">
                  <a href={o.website} target="_blank" rel="noopener noreferrer nofollow" className="hover:underline">{o.website}</a> · {n(o._count.members, 'member')} · {n(o._count.opportunities, 'listing')} · {n(o._count.submissions, 'submission')} · created {o.createdAt.toISOString().slice(0, 10)}
                </p>
              </div>
              <span className="text-xs text-surface-600">{o.verifiedAt ? `Verified ${o.verifiedAt.toISOString().slice(0, 10)}` : 'Not verified'}</span>
              <VerifyOrganizationButton id={o.id} verified={!!o.verifiedAt} name={o.name} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
