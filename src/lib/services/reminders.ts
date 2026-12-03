// Deadline reminder emails, sent by the daily cron job (app/api/cron/expire).
//
// Who: users with a verified email and reminders on (UserProfile.emailReminders).
// What: tracked applications not yet submitted, and saved listings not tracked, that close soon.
// When: WEEK if 2-7 days are left, FINAL if under 2 days are left. One email per user per run.
// Each (user, listing, kind, deadline) is reserved in ReminderSent before sending, so a
// reminder is never sent twice, even if two runs overlap. A failed send releases the reservation.

import prisma from '@/lib/db/client'
import { env } from '@/lib/env'
import { logger } from '@/lib/logger'
import { getMailer, type Email, type Mailer } from '@/lib/email/mailer'
import { PRE_SUBMIT } from '@/lib/applications/logic'

const DAY = 86_400_000
export type ReminderKind = 'WEEK' | 'FINAL'

export function reminderKind(deadline: Date, now: Date): ReminderKind | null {
  const left = deadline.getTime() - now.getTime()
  if (left <= 0) return null
  if (left <= 2 * DAY) return 'FINAL'
  if (left <= 7 * DAY) return 'WEEK'
  return null
}

export interface ReminderItem {
  opportunityId: string
  title: string
  slug: string
  deadline: Date
  kind: ReminderKind
  tracked: boolean
}

export function timeLeft(deadline: Date, now: Date) {
  const h = Math.floor((deadline.getTime() - now.getTime()) / 3_600_000)
  if (h < 1) return 'in under an hour'
  if (h < 48) return `in ${h} hour${h === 1 ? '' : 's'}`
  return `in ${Math.floor(h / 24)} days`
}

function safeZone(tz: string | null | undefined) {
  if (!tz) return 'UTC'
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz })
    return tz
  } catch {
    return 'UTC'
  }
}

const formatDeadline = (d: Date, tz: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(d)

export function reminderEmail(to: string, items: ReminderItem[], opts: { appUrl: string; timeZone?: string | null; now: Date }): Email {
  const tz = safeZone(opts.timeZone)
  const lines = [...items]
    .sort((a, b) => a.deadline.getTime() - b.deadline.getTime())
    .map((i) => [
      `- ${i.title}`,
      `  Closes ${timeLeft(i.deadline, opts.now)}: ${formatDeadline(i.deadline, tz)} (${tz})`,
      `  ${i.tracked ? 'Your application' : 'Saved listing'}: ${opts.appUrl}/opportunities/${i.slug}`,
    ].join('\n'))
  const urgent = items.some((i) => i.kind === 'FINAL')
  return {
    to,
    subject: items.length === 1 ? `Deadline ${urgent ? 'very soon' : 'coming up'}: ${items[0].title}` : `${items.length} deadlines coming up on Globetunity`,
    text: [
      'These opportunities you saved or are applying for close soon. Always check the deadline on the official site.',
      '',
      ...lines,
      '',
      `Stop these emails: ${opts.appUrl}/account/security`,
    ].join('\n'),
  }
}

/** Finds what each eligible user should be reminded about now. Pure query; sends nothing. */
export async function findDueReminders(now = new Date()) {
  const until = new Date(now.getTime() + 7 * DAY)
  const userWhere = { emailVerified: { not: null }, profile: { emailReminders: true } }
  const [apps, saved] = await Promise.all([
    prisma.application.findMany({
      where: {
        status: { in: [...PRE_SUBMIT] },
        user: userWhere,
        OR: [
          { deadline: { gt: now, lte: until } },
          { deadline: null, opportunity: { closingDate: { gt: now, lte: until } } },
        ],
      },
      select: { userId: true, deadline: true, opportunity: { select: { id: true, title: true, slug: true, closingDate: true } } },
    }),
    prisma.savedOpportunity.findMany({
      where: { user: userWhere, opportunity: { status: 'ACTIVE', closingDate: { gt: now, lte: until } } },
      select: { userId: true, opportunity: { select: { id: true, title: true, slug: true, closingDate: true } } },
    }),
  ])

  const byUser = new Map<string, Map<string, ReminderItem>>()
  const add = (userId: string, item: Omit<ReminderItem, 'kind'>) => {
    const kind = reminderKind(item.deadline, now)
    if (!kind) return
    const m = byUser.get(userId) ?? new Map<string, ReminderItem>()
    // A tracked application wins over the same listing saved.
    if (!m.has(item.opportunityId) || item.tracked) m.set(item.opportunityId, { ...item, kind })
    byUser.set(userId, m)
  }
  for (const s of saved) add(s.userId, { opportunityId: s.opportunity.id, title: s.opportunity.title, slug: s.opportunity.slug, deadline: s.opportunity.closingDate!, tracked: false })
  for (const a of apps) add(a.userId, { opportunityId: a.opportunity.id, title: a.opportunity.title, slug: a.opportunity.slug, deadline: (a.deadline ?? a.opportunity.closingDate)!, tracked: true })

  // Drop items already reminded for this kind and deadline.
  const sent = await prisma.reminderSent.findMany({
    where: { userId: { in: [...byUser.keys()] }, sentAt: { gt: new Date(now.getTime() - 30 * DAY) } },
    select: { userId: true, opportunityId: true, kind: true, deadline: true },
  })
  const done = new Set(sent.map((s) => `${s.userId}|${s.opportunityId}|${s.kind}|${s.deadline.getTime()}`))
  const out = new Map<string, ReminderItem[]>()
  for (const [userId, m] of byUser) {
    const items = [...m.values()].filter((i) => !done.has(`${userId}|${i.opportunityId}|${i.kind}|${i.deadline.getTime()}`))
    if (items.length) out.set(userId, items)
  }
  return out
}

export interface ReminderRun {
  users: number
  items: number
  failed: number
  skipped?: 'no-mailer'
}

export async function sendDeadlineReminders(now = new Date(), mailer: Mailer | null = getMailer(), opts: { maxUsers?: number; pauseMs?: number } = {}): Promise<ReminderRun> {
  if (!mailer) return { users: 0, items: 0, failed: 0, skipped: 'no-mailer' }
  const due = await findDueReminders(now)
  const appUrl = env().NEXT_PUBLIC_APP_URL
  let users = 0, items = 0, failed = 0

  for (const [userId, list] of [...due].slice(0, opts.maxUsers ?? 200)) {
    // Reserve each item; a row that already exists means another run has it.
    const reserved: ReminderItem[] = []
    for (const i of list) {
      try {
        await prisma.reminderSent.create({ data: { userId, opportunityId: i.opportunityId, kind: i.kind, deadline: i.deadline, sentAt: now } })
        reserved.push(i)
      } catch {
        // unique violation: already reserved or sent
      }
    }
    if (!reserved.length) continue
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, profile: { select: { timeZone: true } } } })
    if (!u) continue
    try {
      await mailer.send(reminderEmail(u.email, reserved, { appUrl, timeZone: u.profile?.timeZone, now }))
      users++
      items += reserved.length
    } catch (err) {
      failed++
      logger.error('reminder email failed', { err: String(err), mailer: mailer.name })
      await prisma.reminderSent.deleteMany({ where: { userId, sentAt: now, opportunityId: { in: reserved.map((r) => r.opportunityId) } } })
    }
    // Stay under the email provider's request rate (Resend's default is a few per second).
    if (opts.pauseMs !== 0) await new Promise((r) => setTimeout(r, opts.pauseMs ?? 600))
  }
  return { users, items, failed }
}
