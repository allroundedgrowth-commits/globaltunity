import Link from 'next/link'
import { Radar, ArrowRight } from 'lucide-react'
import { pageSession } from '@/lib/auth/guards'
import { getProfile, touchVisit } from '@/lib/db/profile'
import { completeness } from '@/lib/services/profile'
import { missingProfileFields } from '@/lib/profile/completion'
import { messages } from '@/lib/i18n'
import { getLocale } from '@/lib/locale'
import { getRadar } from '@/lib/services/radar'
import { progress } from '@/lib/applications/logic'
import { TOTAL_STEPS } from '@/lib/profile/schema'
import { OpportunityCard } from '@/components/opportunities/OpportunityCard'
import { LocalDateTime } from '@/components/opportunities/LocalDateTime'
import { buttonClass } from '@/components/ui/button-styles'
import { APPLICATION_STATUS_LABELS } from '@/types'
import prisma from '@/lib/db/client'
import { VerifyEmailBanner } from '@/components/auth/VerifyEmailForm'

export const metadata = { title: 'Dashboard' }
export const dynamic = 'force-dynamic'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export default async function DashboardPage() {
  const session = await pageSession()
  const userId = session.user.id
  await touchVisit(userId)
  const profile = await getProfile(userId)
  if (!profile) return null

  const [r, account] = await Promise.all([getRadar(userId, profile), prisma.user.findUnique({ where: { id: userId }, select: { email: true, emailVerified: true } })])
  const tz = profile.timeZone ?? undefined
  const step = profile.onboardingStep
  const missing = missingProfileFields(profile)
  const labels = messages('dashboard', await getLocale())

  // Each line appears only when its number is real and non-zero.
  const radar = [
    r.since && r.counts.newMatches > 0 && { text: `${plural(r.counts.newMatches, 'new opportunity matches', 'new opportunities match')} your profile since your last visit.`, href: '/opportunities' },
    r.counts.deadlinesSoon > 0 && { text: `${plural(r.counts.deadlinesSoon, 'deadline is', 'deadlines are')} coming up in the next 14 days.`, href: '#deadlines' },
    r.counts.needsAttention > 0 && { text: `${plural(r.counts.needsAttention, 'application needs', 'applications need')} your attention.`, href: '#attention' },
    r.since && r.counts.newFullyFunded > 0 && { text: `${plural(r.counts.newFullyFunded, 'new fully funded opportunity is', 'new fully funded opportunities are')} open to you.`, href: '/opportunities?fullyFunded=true' },
  ].filter((x): x is { text: string; href: string } => !!x)

  return (
    <div className="container-page py-8 max-w-6xl space-y-6">
      <h1 className="text-2xl font-bold text-surface-900">Hello, {session.user.name ?? 'there'}</h1>
      {account && !account.emailVerified && <VerifyEmailBanner email={account.email} />}

      {missing.length > 0 && step >= TOTAL_STEPS && (
        <div className="card p-5 border-brand-200 bg-brand-50">
          <p className="font-semibold text-surface-900">{labels.improve}</p>
          <p className="text-sm text-surface-600 mt-1">Adding your {missing[0].label} can resolve more eligibility checks.</p>
          <Link href={missing[0].href} className={buttonClass({}, 'mt-4')}>{labels.add} {missing[0].label}</Link>
        </div>
      )}

      {step < TOTAL_STEPS && (
        <div className="card p-5 border-brand-200 bg-brand-50">
          <p className="font-semibold text-surface-900">{step === 0 ? 'Set up your profile to get matched' : 'Finish setting up your profile'}</p>
          <p className="text-sm text-surface-600 mt-1">Matches depend on your country, education and experience. Most steps can be skipped.</p>
          <Link href={`/onboarding/${Math.min(step + 1, TOTAL_STEPS)}`} className={buttonClass({}, 'mt-4')}>{step === 0 ? 'Start' : 'Continue'}</Link>
        </div>
      )}

      <section className="card p-5" aria-labelledby="radar-h">
        <h2 id="radar-h" className="font-semibold text-surface-900 flex items-center gap-2"><Radar size={18} className="text-brand-600" aria-hidden /> Globetunity Radar</h2>
        {radar.length ? (
          <ul className="mt-3 space-y-2">
            {radar.map((x) => (
              <li key={x.text}><Link href={x.href} className="text-sm text-surface-800 hover:text-brand-700 inline-flex items-center gap-1.5">{x.text} <ArrowRight size={13} aria-hidden /></Link></li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-surface-600">
            {r.since ? 'Nothing new since your last visit, and no deadlines in the next 14 days.' : 'Your Radar starts tracking from this visit. Next time, new matches since today will show here.'}
          </p>
        )}
      </section>

      <div className="grid sm:grid-cols-4 gap-4">
        {[
          [labels.profileFilled, `${completeness(profile)}%`, '/profile'],
          [labels.saved, String(r.counts.saved), '/saved'],
          [labels.activeApplications, String(r.counts.activeApplications), '/applications'],
          [labels.recommended, String(r.recommended.length), '#recommended'],
        ].map(([label, value, href]) => (
          <Link key={label} href={href} className="card p-4 hover:border-brand-200">
            <p className="text-sm text-surface-500">{label}</p>
            <p className="text-2xl font-bold text-surface-900 mt-1">{value}</p>
          </Link>
        ))}
      </div>

      {r.nextActions.length > 0 && (
        <section className="card p-5" aria-labelledby="next-h">
          <h2 id="next-h" className="font-semibold text-surface-900 mb-3">{labels.nextSteps}</h2>
          <ol className="space-y-2 list-decimal list-inside">
            {r.nextActions.map((a) => <li key={a.text} className="text-sm"><Link href={a.href} className="text-surface-800 hover:text-brand-700">{a.text}</Link></li>)}
          </ol>
        </section>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <section id="deadlines" className="card p-5" aria-labelledby="dl-h">
          <h2 id="dl-h" className="font-semibold text-surface-900 mb-3">{labels.deadlines}</h2>
          {r.deadlines.length ? (
            <ul className="divide-y divide-surface-100">
              {r.deadlines.map((d) => (
                <li key={d.key} className="py-2 flex justify-between gap-3 text-sm">
                  <Link href={d.applicationId ? `/applications/${d.applicationId}` : `/opportunities/${d.slug}`} className="text-surface-800 hover:text-brand-700 truncate">{d.title}</Link>
                  <span className="text-surface-600 whitespace-nowrap"><LocalDateTime iso={d.date!.toISOString()} timeZone={tz} withTime={false} relative /></span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-surface-500">{labels.noDeadlines}</p>}
        </section>

        <section id="attention" className="card p-5" aria-labelledby="ap-h">
          <h2 id="ap-h" className="font-semibold text-surface-900 mb-3">{labels.activeApplications}</h2>
          {r.activeApplications.length ? (
            <ul className="divide-y divide-surface-100">
              {r.activeApplications.slice(0, 6).map((a) => {
                const warn = r.attention.find((x) => x.app.id === a.id)?.reason
                return (
                  <li key={a.id} className="py-2 text-sm">
                    <div className="flex justify-between gap-3">
                      <Link href={`/applications/${a.id}`} className="text-surface-800 hover:text-brand-700 truncate">{a.opportunity.title}</Link>
                      <span className="text-surface-500 whitespace-nowrap">{APPLICATION_STATUS_LABELS[a.status]} · {progress(a.checklist)}%</span>
                    </div>
                    {warn && <p className="text-xs text-warning-600 mt-0.5">{warn}</p>}
                  </li>
                )
              })}
            </ul>
          ) : <p className="text-sm text-surface-500">{labels.noApplications}</p>}
        </section>
      </div>

      <section id="recommended" aria-labelledby="rec-h">
        <div className="flex items-baseline justify-between mb-3">
          <h2 id="rec-h" className="font-semibold text-surface-900">{labels.recommendedForYou}</h2>
          <Link href="/opportunities" className="text-sm text-brand-600 hover:underline">{labels.seeAll}</Link>
        </div>
        {r.recommended.length ? (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {r.recommended.map((o) => <OpportunityCard key={o.id} opportunity={o} timeZone={tz} />)}
          </div>
        ) : (
          <p className="card p-5 text-sm text-surface-600">No open opportunities fit your profile right now. Listings with closed rounds or rules you do not meet are left out.</p>
        )}
      </section>

      {r.recentlyViewed.length > 0 && (
        <section aria-labelledby="rv-h">
          <h2 id="rv-h" className="font-semibold text-surface-900 mb-3">Recently viewed</h2>
          <ul className="flex flex-wrap gap-2">
            {r.recentlyViewed.map((o) => (
              <li key={o.id}><Link href={`/opportunities/${o.slug}`} className="inline-block rounded-full border border-surface-200 bg-white px-3 py-1 text-sm text-surface-700 hover:border-brand-200">{o.title}</Link></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
