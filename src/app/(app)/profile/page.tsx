import { pageSession } from '@/lib/auth/guards'
import { getProfile } from '@/lib/db/profile'
import { getCategories } from '@/lib/db/opportunities'
import { STEPS, TOTAL_STEPS } from '@/lib/profile/schema'
import { toFormValues } from '@/lib/profile/form-values'
import { completeness } from '@/lib/services/profile'
import { ProfileSectionForm } from '@/components/profile/ProfileSectionForm'
import { DeleteAccount } from '@/components/profile/DeleteAccount'
import prisma from '@/lib/db/client'

export const metadata = { title: 'My profile' }

export default async function ProfilePage() {
  const session = await pageSession()
  const userId = session.user.id
  const [profile, categories, account] = await Promise.all([getProfile(userId), getCategories(), prisma.user.findUnique({ where: { id: userId }, select: { password: true } })])
  const initial = toFormValues(profile)
  const cats = categories.map((c) => ({ slug: c.slug, name: c.name }))

  return (
    <div className="container-page py-8 max-w-3xl">
      <h1 className="text-2xl font-bold text-surface-900">My profile</h1>
      <p className="text-sm text-surface-500 mt-1 mb-6">
        {completeness(profile)}% of the fields used for matching are filled in. Missing fields show up as
        &ldquo;needs confirmation&rdquo; on opportunities.
      </p>

      <div className="space-y-4">
        {STEPS.map((s) => (
          <details key={s.n} className="card" open={s.n === 1}>
            <summary className="p-5 cursor-pointer font-semibold text-surface-900 select-none">{s.title}</summary>
            <div className="px-5 pb-5">
              <ProfileSectionForm step={s.n} mode="edit" required={s.required} lastStep={TOTAL_STEPS} initial={initial} categories={cats} />
            </div>
          </details>
        ))}
        <details className="card border-danger-100">
          <summary className="p-5 cursor-pointer font-semibold text-danger-600 select-none">Delete account</summary>
          <div className="px-5 pb-5"><DeleteAccount hasPassword={!!account?.password} /></div>
        </details>
      </div>
    </div>
  )
}
