import { listCategories } from '@/lib/services/admin'
import { EMPTY_FORM } from '@/lib/admin/form'
import { OpportunityForm } from '@/components/admin/OpportunityForm'

export const metadata = { title: 'Admin · Add opportunity' }

export default async function NewOpportunity() {
  const cats = await listCategories()
  return (
    <>
      <h1 className="text-2xl font-bold text-surface-900 mb-1">Add opportunity</h1>
      <p className="text-sm text-surface-500 mb-6">Leave a field empty when the official source does not state it. Never estimate deadlines or amounts.</p>
      <OpportunityForm id={null} initial={EMPTY_FORM} categories={cats.map((c) => ({ slug: c.slug, name: c.name }))} />
    </>
  )
}
