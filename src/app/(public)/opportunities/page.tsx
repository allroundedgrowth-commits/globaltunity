import { Suspense } from 'react'
import { Search, Filter, SlidersHorizontal } from 'lucide-react'
import { OpportunityCard } from '@/components/opportunities/OpportunityCard'
import { getOpportunities, getCategories } from '@/lib/db/opportunities'
import { auth } from '@/lib/auth'
import { getUserSavedOpportunityIds } from '@/lib/db/opportunities'
import type { OpportunityFilters } from '@/types'
import Link from 'next/link'

interface SearchParams {
  q?: string
  category?: string
  educationLevel?: string
  fundingType?: string
  isFullyFunded?: string
  isRemote?: string
  sort?: string
  page?: string
}

export const metadata = {
  title: 'Browse Opportunities',
  description: 'Discover scholarships, fellowships, grants, internships and global opportunities.',
}

export default async function OpportunitiesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const params = await searchParams
  const session = await auth()

  const filters: OpportunityFilters = {
    q: params.q,
    category: params.category,
    educationLevel: params.educationLevel as any,
    fundingType: params.fundingType as any,
    isFullyFunded: params.isFullyFunded === 'true',
    isRemote: params.isRemote === 'true',
    sort: (params.sort as any) || 'newest',
    page: parseInt(params.page || '1'),
    limit: 24,
  }

  const [result, categories, savedIds] = await Promise.all([
    getOpportunities(filters),
    getCategories(),
    session?.user ? getUserSavedOpportunityIds((session.user as any).id) : Promise.resolve([]),
  ])

  const savedSet = new Set(savedIds)

  return (
    <div className="min-h-screen bg-surface-50">
      {/* Header */}
      <div className="bg-white border-b border-surface-200">
        <div className="container-page py-8">
          <h1 className="text-2xl font-bold text-surface-900 mb-1">Browse Opportunities</h1>
          <p className="text-surface-500 text-sm">
            {result.total.toLocaleString()} opportunities found
            {params.q && ` for "${params.q}"`}
            {params.category && ` in ${params.category}`}
          </p>
        </div>
      </div>

      <div className="container-page py-8">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Sidebar filters */}
          <aside className="w-full lg:w-64 flex-shrink-0">
            <div className="card p-5">
              <h2 className="text-sm font-semibold text-surface-900 mb-4 flex items-center gap-2">
                <SlidersHorizontal size={15} /> Filters
              </h2>

              <form method="GET" className="space-y-5">
                {/* Preserve search query */}
                {params.q && <input type="hidden" name="q" value={params.q} />}

                {/* Search */}
                <div>
                  <label className="label">Search</label>
                  <div className="relative">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" />
                    <input
                      type="text"
                      name="q"
                      defaultValue={params.q}
                      placeholder="Keywords..."
                      className="input pl-9 text-sm"
                    />
                  </div>
                </div>

                {/* Category */}
                <div>
                  <label className="label">Category</label>
                  <select name="category" defaultValue={params.category || ''} className="input text-sm">
                    <option value="">All categories</option>
                    {categories.map((cat: any) => (
                      <option key={cat.id} value={cat.slug}>
                        {cat.icon} {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Education Level */}
                <div>
                  <label className="label">Education Level</label>
                  <select name="educationLevel" defaultValue={params.educationLevel || ''} className="input text-sm">
                    <option value="">Any level</option>
                    <option value="SECONDARY">Secondary School</option>
                    <option value="UNDERGRADUATE">Undergraduate</option>
                    <option value="POSTGRADUATE">Postgraduate</option>
                    <option value="PHD">PhD</option>
                    <option value="PROFESSIONAL">Professional</option>
                  </select>
                </div>

                {/* Funding Type */}
                <div>
                  <label className="label">Funding</label>
                  <select name="fundingType" defaultValue={params.fundingType || ''} className="input text-sm">
                    <option value="">Any funding</option>
                    <option value="FULLY_FUNDED">Fully Funded</option>
                    <option value="PARTIAL_FUNDING">Partial Funding</option>
                    <option value="STIPEND">Stipend</option>
                    <option value="GRANT">Grant</option>
                    <option value="PRIZE">Prize</option>
                  </select>
                </div>

                {/* Checkboxes */}
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-sm text-surface-700 cursor-pointer">
                    <input type="checkbox" name="isFullyFunded" value="true" defaultChecked={params.isFullyFunded === 'true'} className="rounded border-surface-300 text-brand-600" />
                    Fully funded only
                  </label>
                  <label className="flex items-center gap-2 text-sm text-surface-700 cursor-pointer">
                    <input type="checkbox" name="isRemote" value="true" defaultChecked={params.isRemote === 'true'} className="rounded border-surface-300 text-brand-600" />
                    Remote only
                  </label>
                </div>

                {/* Sort */}
                <div>
                  <label className="label">Sort by</label>
                  <select name="sort" defaultValue={params.sort || 'newest'} className="input text-sm">
                    <option value="newest">Newest first</option>
                    <option value="deadline">Deadline (soonest)</option>
                    <option value="relevance">Most viewed</option>
                  </select>
                </div>

                <button type="submit" className="btn-primary w-full text-sm">
                  Apply Filters
                </button>

                {(params.q || params.category || params.educationLevel || params.fundingType || params.isFullyFunded || params.isRemote) && (
                  <Link href="/opportunities" className="block text-center text-xs text-surface-500 hover:text-surface-700">
                    Clear all filters
                  </Link>
                )}
              </form>
            </div>
          </aside>

          {/* Results */}
          <div className="flex-1">
            {result.items.length === 0 ? (
              <div className="card p-12 text-center">
                <p className="text-4xl mb-3">🔍</p>
                <h3 className="font-semibold text-surface-900 mb-2">No opportunities found</h3>
                <p className="text-sm text-surface-500 mb-4">Try adjusting your filters or search terms.</p>
                <Link href="/opportunities" className="text-sm font-medium text-brand-600 hover:text-brand-700">
                  Clear filters →
                </Link>
              </div>
            ) : (
              <>
                {!session && (
                  <div className="mb-5 p-4 bg-brand-50 border border-brand-100 rounded-xl text-sm text-brand-700 flex items-center gap-3">
                    <span className="text-lg">✨</span>
                    <span>
                      <Link href="/auth/register" className="font-semibold hover:underline">Create a free profile</Link>{' '}
                      to see your personalized match score for every opportunity.
                    </span>
                  </div>
                )}

                <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {result.items.map((opp) => (
                    <OpportunityCard
                      key={opp.id}
                      opportunity={opp}
                      saved={savedSet.has(opp.id)}
                    />
                  ))}
                </div>

                {/* Pagination */}
                {result.totalPages > 1 && (
                  <div className="flex justify-center gap-2 mt-8">
                    {Array.from({ length: Math.min(result.totalPages, 7) }, (_, i) => i + 1).map((p) => {
                      const pageParams = new URLSearchParams(params as any)
                      pageParams.set('page', String(p))
                      return (
                        <Link
                          key={p}
                          href={`/opportunities?${pageParams}`}
                          className={`w-9 h-9 flex items-center justify-center rounded-lg text-sm font-medium transition-colors ${
                            p === result.page
                              ? 'bg-brand-600 text-white'
                              : 'bg-white border border-surface-200 text-surface-700 hover:bg-surface-50'
                          }`}
                        >
                          {p}
                        </Link>
                      )
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
