import Link from 'next/link'
import { findDuplicates } from '@/lib/services/admin'
import { DismissDuplicate } from '@/components/admin/AdminButtons'

export const metadata = { title: 'Admin · Duplicates' }

export default async function Duplicates() {
  const groups = await findDuplicates()
  return (
    <>
      <h1 className="text-2xl font-bold text-surface-900 mb-1">Possible duplicates</h1>
      <p className="text-sm text-surface-500 mb-6">
        Listings with the same title and provider cannot coexist. These share an application URL instead, which can be legitimate
        (one portal for several programmes). Nothing is merged automatically: archive one, or dismiss the group.
      </p>
      {groups.length === 0 ? <p className="card p-5 text-sm text-surface-600">No possible duplicates.</p> : (
        <ul className="space-y-3">
          {groups.map((g) => (
            <li key={g.key} className="card p-4">
              <p className="text-xs text-surface-500 mb-2">{g.reason}: {g.key}</p>
              <ul className="space-y-1 mb-3">
                {g.items.map((o) => <li key={o.id}><Link href={`/admin/opportunities/${o.id}`} className="text-sm text-brand-700 hover:underline">{o.title}</Link> <span className="text-xs text-surface-500">· {o.providerName}</span></li>)}
              </ul>
              <DismissDuplicate k={g.key} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
