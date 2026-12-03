import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { pageSession } from '@/lib/auth/guards'
import { getApplication } from '@/lib/db/applications'
import { getProfile } from '@/lib/db/profile'
import { effectiveDeadline, needsAttention } from '@/lib/applications/logic'
import { ApplicationEditor } from '@/components/applications/ApplicationEditor'
import { LocalDateTime } from '@/components/opportunities/LocalDateTime'
import { VerificationBadge } from '@/components/opportunities/badges'
import { buttonClass } from '@/components/ui/button-styles'
import { ApplicationDocuments } from '@/components/applications/ApplicationDocuments'
import { ACCEPT, documentsEnabled, listDocuments } from '@/lib/services/documents'

export const metadata = { title: 'Application' }

const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : '')

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await pageSession()
  const userId = session.user.id
  // Scoped by user: another user's id returns 404, not their data.
  const [a, profile, docs] = await Promise.all([getApplication(userId, id), getProfile(userId), listDocuments(userId, id)])
  if (!a) notFound()

  const deadline = effectiveDeadline(a)
  const warn = needsAttention(a, new Date())

  return (
    <div className="container-page py-8 max-w-3xl">
      <Link href="/applications" className="text-sm text-surface-500 hover:text-brand-600 inline-flex items-center gap-1.5 mb-4"><ArrowLeft size={14} aria-hidden /> My applications</Link>

      <header className="card p-5 mb-5">
        <div className="flex flex-wrap items-center gap-2 mb-1">
          <span className="text-xs text-surface-500">{a.opportunity.category.name} · {a.opportunity.providerName}</span>
          <VerificationBadge status={a.opportunity.verificationStatus} />
        </div>
        <h1 className="text-xl font-bold text-surface-900">{a.opportunity.title}</h1>
        <p className="text-sm text-surface-600 mt-2">
          Deadline:{' '}
          {deadline ? <LocalDateTime iso={deadline.toISOString()} timeZone={profile?.timeZone ?? undefined} relative /> : 'not stated'}
          {a.deadline && <span className="text-surface-500"> (your own date)</span>}
        </p>
        {warn && <p role="alert" className="mt-2 text-sm text-warning-600">{warn}</p>}
        <div className="flex flex-wrap gap-2 mt-4">
          <a href={a.opportunity.applicationUrl} target="_blank" rel="noopener noreferrer" className={buttonClass({ size: 'sm' })}>Official application <ExternalLink size={12} aria-hidden /></a>
          <Link href={`/opportunities/${a.opportunity.slug}`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>Listing and match</Link>
        </div>
      </header>

      <ApplicationEditor
        id={a.id}
        status={a.status}
        checklist={a.checklist}
        notes={a.notes ?? ''}
        deadline={day(a.deadline)}
        submittedAt={day(a.submittedAt)}
        decisionAt={day(a.decisionAt)}
      />
      <ApplicationDocuments applicationId={a.id} documents={docs.map((d) => ({ id: d.id, name: d.name, size: d.size }))} enabled={documentsEnabled()} accept={ACCEPT} />
    </div>
  )
}
