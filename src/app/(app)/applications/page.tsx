import Link from 'next/link'
import { pageSession } from '@/lib/auth/guards'
import { listApplications } from '@/lib/db/applications'
import { getProfile } from '@/lib/db/profile'
import { effectiveDeadline, FINISHED, IN_REVIEW, needsAttention, PRE_SUBMIT, progress } from '@/lib/applications/logic'
import { LocalDateTime } from '@/components/opportunities/LocalDateTime'
import { buttonClass } from '@/components/ui/button-styles'
import { APPLICATION_STATUS_COLORS, APPLICATION_STATUS_LABELS, type ApplicationWithOpportunity } from '@/types'
import { messages } from '@/lib/i18n'
import { getLocale } from '@/lib/locale'

export const metadata = { title: 'My applications' }

function Row({ a, tz, now, labels }: { a: ApplicationWithOpportunity; tz?: string; now: Date; labels: Record<string, string> }) {
  const d = effectiveDeadline(a)
  const warn = needsAttention(a, now)
  return (
    <li className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <Link href={`/applications/${a.id}`} className="font-medium text-surface-900 hover:text-brand-700">{a.opportunity.title}</Link>
          <p className="text-xs text-surface-500">{a.opportunity.providerName}</p>
        </div>
        <span className={`badge ${APPLICATION_STATUS_COLORS[a.status]}`}>{APPLICATION_STATUS_LABELS[a.status]}</span>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-xs text-surface-600">
        <span>{labels.checklist} {progress(a.checklist)}%</span>
        <span>{labels.deadline}: {d ? <LocalDateTime iso={d.toISOString()} timeZone={tz} withTime={false} relative /> : labels.notStated}</span>
        {a.submittedAt && <span>Submitted <LocalDateTime iso={a.submittedAt.toISOString()} withTime={false} /></span>}
      </div>
      {warn && <p className="mt-2 text-xs font-medium text-warning-600">{warn}</p>}
    </li>
  )
}

export default async function ApplicationsPage() {
  const session = await pageSession()
  const userId = session.user.id
  const [apps, profile] = await Promise.all([listApplications(userId), getProfile(userId)])
  const tz = profile?.timeZone ?? undefined
  const now = new Date()
  const labels = messages('applications', await getLocale())

  const groups = [
    { title: labels.inProgress, items: apps.filter((a) => PRE_SUBMIT.includes(a.status)) },
    { title: labels.submitted, items: apps.filter((a) => IN_REVIEW.includes(a.status)) },
    { title: labels.finished, items: apps.filter((a) => FINISHED.includes(a.status)) },
  ]

  return (
    <div className="container-page py-8 max-w-4xl">
      <h1 className="text-2xl font-bold text-surface-900 mb-6">{labels.title}</h1>
      {apps.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-surface-700 mb-1">{labels.noApplications}</p>
          <p className="text-sm text-surface-500 mb-4">{labels.emptyHelp}</p>
          <Link href="/opportunities" className={buttonClass()}>{labels.find}</Link>
        </div>
      ) : (
        groups.filter((g) => g.items.length).map((g) => (
          <section key={g.title} className="mb-8" aria-labelledby={`g-${g.title}`}>
            <h2 id={`g-${g.title}`} className="text-sm font-semibold text-surface-500 uppercase tracking-wide mb-3">{g.title} ({g.items.length})</h2>
            <ul className="space-y-3">{g.items.map((a) => <Row key={a.id} a={a} tz={tz} now={now} labels={labels} />)}</ul>
          </section>
        ))
      )}
    </div>
  )
}
