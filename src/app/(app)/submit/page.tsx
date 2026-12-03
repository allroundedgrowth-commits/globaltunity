import { getCategories } from '@/lib/db/opportunities'
import { EMPTY_FORM } from '@/lib/admin/form'
import { OpportunityForm } from '@/components/admin/OpportunityForm'
import { pageSession } from '@/lib/auth/guards'
import { myOrganizations } from '@/lib/services/organizations'

export const metadata = { title: 'Submit an opportunity' }

export default async function SubmitPage({ searchParams }: { searchParams: Promise<{ org?: string }> }) {
  const { org } = await searchParams
  const session = await pageSession()
  const [cats, mine] = await Promise.all([getCategories(), myOrganizations(session.user.id)])
  const orgs = mine.map((m) => ({ id: m.organization.id, name: m.organization.name, slug: m.organization.slug }))
  return (
    <div className="container-page py-8 max-w-4xl">
      <h1 className="text-2xl font-bold text-surface-900 mb-1">Submit an opportunity</h1>
      <p className="text-sm text-surface-600 mb-6">
        Know a programme that should be listed? Fill in what the official page says and leave the rest empty. An administrator reviews every submission before it is published, and it is shown as “not verified” until checked against the official source. Submitting an opportunity is free; there is no listing fee.
      </p>
      <OpportunityForm id={null} mode="submit" initial={EMPTY_FORM} categories={cats.map((c) => ({ slug: c.slug, name: c.name }))}
        organizations={orgs.map(({ id, name }) => ({ id, name }))} defaultOrganizationId={orgs.find((o) => o.slug === org)?.id ?? ''} />
    </div>
  )
}
