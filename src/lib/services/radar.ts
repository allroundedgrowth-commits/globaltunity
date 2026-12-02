// Globetunity Radar (spec 09 R5). Every number is computed from the user's records
// and the live opportunity table. Nothing is stored or typed in.

import prisma from '@/lib/db/client'
import { findSearchCandidates, getSavedOpportunities, parseOpportunity } from '@/lib/db/opportunities'
import { listApplications } from '@/lib/db/applications'
import { effectiveDeadline, FINISHED, needsAttention, SOON_DAYS } from '@/lib/applications/logic'
import { recommendations, withMatches } from './matching'
import type { UserProfileData } from '@/types'

const DAY = 86_400_000

export async function getRadar(userId: string, profile: UserProfileData, now = new Date()) {
  const since = profile.previousSeenAt ?? null

  const [active, apps, saved, viewedRows] = await Promise.all([
    findSearchCandidates({}, now),
    listApplications(userId),
    getSavedOpportunities(userId),
    prisma.recentlyViewedOpportunity.findMany({
      where: { userId }, orderBy: { viewedAt: 'desc' }, take: 6, include: { opportunity: { include: { category: true } } },
    }),
  ])

  const recommended = recommendations(withMatches(active, profile, now), now)
  const isNew = (d: Date) => (since ? d > since : false)
  const newMatches = recommended.filter((o) => isNew(o.createdAt))
  const newFullyFunded = newMatches.filter((o) => o.isFullyFunded)

  const tracked = new Set(apps.map((a) => a.opportunityId))
  const soon = (d: Date | null) => !!d && d >= now && d.getTime() - now.getTime() <= SOON_DAYS * DAY

  // Upcoming deadlines among things the user cares about: tracked (not finished) and saved.
  const deadlines = [
    ...apps.filter((a) => !FINISHED.includes(a.status)).map((a) => ({ key: a.opportunityId, title: a.opportunity.title, slug: a.opportunity.slug, date: effectiveDeadline(a), applicationId: a.id as string | null })),
    ...saved.filter((o) => !tracked.has(o.id)).map((o) => ({ key: o.id, title: o.title, slug: o.slug, date: o.closingDate, applicationId: null })),
  ].filter((d) => soon(d.date)).sort((a, b) => a.date!.getTime() - b.date!.getTime())

  const attention = apps.map((a) => ({ app: a, reason: needsAttention(a, now) })).filter((x): x is { app: typeof x.app; reason: string } => !!x.reason)

  const nextActions: { text: string; href: string }[] = []
  if (!profile.countryOfResidence || !profile.educationLevel || !profile.dateOfBirth) {
    nextActions.push({ text: 'Add your country, education and date of birth so more eligibility checks can be completed', href: '/profile' })
  }
  for (const x of attention.slice(0, 3)) nextActions.push({ text: `${x.app.opportunity.title}: ${x.reason.toLowerCase()}`, href: `/applications/${x.app.id}` })
  const untrackedStrong = recommended.find((o) => o.match.category === 'STRONG_MATCH' && !tracked.has(o.id))
  if (untrackedStrong) nextActions.push({ text: `Start your application for ${untrackedStrong.title}`, href: `/opportunities/${untrackedStrong.slug}` })

  return {
    since,
    counts: {
      newMatches: newMatches.length,
      deadlinesSoon: deadlines.length,
      needsAttention: attention.length,
      newFullyFunded: newFullyFunded.length,
      saved: saved.length,
      activeApplications: apps.filter((a) => !FINISHED.includes(a.status)).length,
    },
    recommended: recommended.slice(0, 6),
    deadlines: deadlines.slice(0, 6),
    attention,
    activeApplications: apps.filter((a) => !FINISHED.includes(a.status)),
    saved: saved.slice(0, 6),
    recentlyViewed: viewedRows.map((v) => parseOpportunity(v.opportunity)),
    nextActions,
  }
}
