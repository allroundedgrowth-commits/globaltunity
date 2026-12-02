import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { getProfile } from '@/lib/db/profile'
import { getCategories } from '@/lib/db/opportunities'
import { STEPS, TOTAL_STEPS } from '@/lib/profile/schema'
import { toFormValues } from '@/lib/profile/form-values'
import { ProfileSectionForm } from '@/components/profile/ProfileSectionForm'

export const metadata = { title: 'Set up your profile' }

export default async function OnboardingStepPage({ params }: { params: Promise<{ step: string }> }) {
  const { step: raw } = await params
  const n = Number(raw)
  const def = STEPS.find((s) => s.n === n)
  if (!def) notFound()

  const session = await auth()
  if (!session?.user?.id) redirect('/auth/login')

  const [profile, categories] = await Promise.all([getProfile(session.user.id), getCategories()])

  // The first step is required, so later steps wait until it is saved.
  if (n > 1 && !profile?.countryOfResidence) redirect('/onboarding/1')

  return (
    <div className="min-h-screen bg-surface-50 px-4 py-10">
      <div className="max-w-xl mx-auto">
        <div className="mb-6">
          <div className="flex items-center justify-between text-xs text-surface-500 mb-2">
            <span>Step {n} of {TOTAL_STEPS}</span>
            <Link href="/dashboard" className="hover:text-surface-700">Finish later</Link>
          </div>
          <div className="h-1.5 rounded-full bg-surface-200" role="progressbar" aria-valuemin={1} aria-valuemax={TOTAL_STEPS} aria-valuenow={n} aria-label="Onboarding progress">
            <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${(n / TOTAL_STEPS) * 100}%` }} />
          </div>
        </div>

        <div className="card p-6 sm:p-8">
          <h1 className="text-xl font-bold text-surface-900 mb-1">{def.title}</h1>
          <p className="text-sm text-surface-500 mb-6">
            {def.required ? 'We need this one to check eligibility.' : 'Optional. Skip it if you prefer. You can add it later.'}
          </p>
          <ProfileSectionForm
            step={n}
            mode="onboarding"
            required={def.required}
            lastStep={TOTAL_STEPS}
            initial={toFormValues(profile)}
            categories={categories.map((c) => ({ slug: c.slug, name: c.name }))}
          />
        </div>
      </div>
    </div>
  )
}
