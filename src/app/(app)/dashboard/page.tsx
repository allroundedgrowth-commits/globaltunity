import Link from 'next/link'
import { auth } from '@/lib/auth'
import prisma from '@/lib/db/client'
import { getProfile } from '@/lib/db/profile'
import { completeness } from '@/lib/services/profile'
import { TOTAL_STEPS } from '@/lib/profile/schema'

export const metadata = { title: 'Dashboard' }

// Phase 1 dashboard: only counts that exist today. Radar, matches and deadlines arrive in phases 3 and 4.
export default async function DashboardPage() {
  const session = await auth()
  const userId = session!.user.id

  const [profile, saved, applications] = await Promise.all([
    getProfile(userId),
    prisma.savedOpportunity.count({ where: { userId } }),
    prisma.application.count({ where: { userId } }),
  ])

  const step = profile?.onboardingStep ?? 0
  const pct = completeness(profile)

  return (
    <div className="container-page py-8 max-w-4xl">
      <h1 className="text-2xl font-bold text-surface-900">Hello, {session!.user.name ?? 'there'}</h1>

      {step < TOTAL_STEPS && (
        <div className="card p-5 mt-6 border-brand-200 bg-brand-50">
          <p className="font-semibold text-surface-900">
            {step === 0 ? 'Set up your profile to get matched' : 'Finish setting up your profile'}
          </p>
          <p className="text-sm text-surface-600 mt-1">
            Matches depend on your country, education and experience. Each step is short and most can be skipped.
          </p>
          <Link href={`/onboarding/${Math.min(step + 1, TOTAL_STEPS)}`} className="btn-primary mt-4">
            {step === 0 ? 'Start' : 'Continue'}
          </Link>
        </div>
      )}

      <div className="grid sm:grid-cols-3 gap-4 mt-6">
        <div className="card p-5">
          <p className="text-sm text-surface-500">Profile completeness</p>
          <p className="text-3xl font-bold text-surface-900 mt-1">{pct}%</p>
          <Link href="/profile" className="text-sm text-brand-600 hover:underline">Edit profile</Link>
        </div>
        <div className="card p-5">
          <p className="text-sm text-surface-500">Saved opportunities</p>
          <p className="text-3xl font-bold text-surface-900 mt-1">{saved}</p>
        </div>
        <div className="card p-5">
          <p className="text-sm text-surface-500">Applications tracked</p>
          <p className="text-3xl font-bold text-surface-900 mt-1">{applications}</p>
        </div>
      </div>

      <div className="mt-6">
        <Link href="/opportunities" className="btn-secondary">Browse opportunities</Link>
      </div>
    </div>
  )
}
