import Link from 'next/link'
import { pageSession } from '@/lib/auth/guards'
import prisma from '@/lib/db/client'
import { getSavedOpportunities } from '@/lib/db/opportunities'
import { getProfile } from '@/lib/db/profile'
import { entitlementsFor } from '@/lib/entitlements'
import { withMatches } from '@/lib/services/matching'
import { OpportunityCard } from '@/components/opportunities/OpportunityCard'
import { buttonClass } from '@/components/ui/button-styles'

export const metadata = { title: 'Saved opportunities' }

export default async function SavedPage() {
  const session = await pageSession()
  const userId = session.user.id
  const [saved, profile, user] = await Promise.all([
    getSavedOpportunities(userId),
    getProfile(userId),
    prisma.user.findUnique({ where: { id: userId }, select: { plan: true } }),
  ])
  const items = profile ? withMatches(saved, profile) : saved
  const limit = entitlementsFor(user?.plan).savedLimit

  return (
    <div className="container-page py-8">
      <div className="flex items-baseline justify-between mb-6">
        <h1 className="text-2xl font-bold text-surface-900">Saved opportunities</h1>
        <p className="text-sm text-surface-500">{saved.length} of {limit} saved</p>
      </div>
      {items.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-surface-700 mb-4">Nothing saved yet. Use “Save opportunity” on any listing.</p>
          <Link href="/opportunities" className={buttonClass()}>Browse opportunities</Link>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.map((o) => <OpportunityCard key={o.id} opportunity={o} timeZone={profile?.timeZone ?? undefined} />)}
        </div>
      )}
    </div>
  )
}
