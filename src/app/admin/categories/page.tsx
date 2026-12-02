import { listCategories } from '@/lib/services/admin'
import { CategoryRow } from '@/components/admin/AdminButtons'

export const metadata = { title: 'Admin · Categories' }

export default async function Categories() {
  const cats = await listCategories()
  return (
    <>
      <h1 className="text-2xl font-bold text-surface-900 mb-1">Opportunity types</h1>
      <p className="text-sm text-surface-500 mb-6">Types are data: adding one needs no code change. Hiding a type keeps its listings.</p>
      <div className="card p-5 space-y-5">
        {cats.map((c) => (
          <div key={c.id}>
            <CategoryRow c={c} />
            <p className="text-xs text-surface-500 mt-1">{c._count.opportunities} listing(s)</p>
          </div>
        ))}
        <div className="border-t border-surface-100 pt-5">
          <CategoryRow c={{ id: null, slug: '', name: '', icon: null, isActive: true, sortOrder: cats.length + 1 }} />
        </div>
      </div>
    </>
  )
}
