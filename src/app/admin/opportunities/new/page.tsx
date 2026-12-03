import { listCategories } from '@/lib/services/admin'
import { feedItemDraft } from '@/lib/services/feeds'
import { EMPTY_FORM } from '@/lib/admin/form'
import { OpportunityForm } from '@/components/admin/OpportunityForm'

export const metadata = { title: 'Admin · Add opportunity' }

export default async function NewOpportunity({ searchParams }: { searchParams: Promise<{ feedItem?: string }> }) {
  const { feedItem } = await searchParams
  const [cats, draft] = await Promise.all([listCategories(), feedItem ? feedItemDraft(feedItem) : Promise.resolve(null)])
  return (
    <>
      <h1 className="text-2xl font-bold text-surface-900 mb-1">Add opportunity</h1>
      <p className="text-sm text-surface-500 mb-6">Leave a field empty when the official source does not state it. Never estimate deadlines or amounts.</p>
      {draft && (
        <p role="status" className="mb-6 rounded-lg border border-warning-100 bg-warning-50 px-4 py-3 text-sm text-surface-800">
          Started from the {draft.item.source} feed item &ldquo;{draft.item.title}&rdquo;. Only the title, link and summary came from the feed.
          Open the official page, fill in what it states, then mark the item as done on the Feeds page.
        </p>
      )}
      <OpportunityForm id={null} initial={draft ? { ...EMPTY_FORM, ...draft.form } : EMPTY_FORM} categories={cats.map((c) => ({ slug: c.slug, name: c.name }))} />
    </>
  )
}
