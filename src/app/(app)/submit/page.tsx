import { getCategories } from '@/lib/db/opportunities'
import { EMPTY_FORM } from '@/lib/admin/form'
import { OpportunityForm } from '@/components/admin/OpportunityForm'

export const metadata = { title: 'Submit an opportunity' }

export default async function SubmitPage() {
  const cats = await getCategories()
  return (
    <div className="container-page py-8 max-w-4xl">
      <h1 className="text-2xl font-bold text-surface-900 mb-1">Submit an opportunity</h1>
      <p className="text-sm text-surface-600 mb-6">
        Know a programme that should be listed? Fill in what the official page says and leave the rest empty. An administrator reviews every
        submission before it is published, and it is shown as “not verified” until checked against the official source.
      </p>
      <OpportunityForm id={null} mode="submit" initial={EMPTY_FORM} categories={cats.map((c) => ({ slug: c.slug, name: c.name }))} />
    </div>
  )
}
