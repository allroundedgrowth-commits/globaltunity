// Outgoing email (spec 13 R2). One interface, two transports:
// - Resend (HTTPS API) when RESEND_API_KEY and EMAIL_FROM are set
// - a local outbox table outside production, so development and tests never log secrets
// In production without a provider there is no mailer, and callers must not pretend to send.

import { env } from '@/lib/env'
import { writeOutbox } from '@/lib/db/outbox'

export interface Email {
  to: string
  subject: string
  text: string
}

export interface Mailer {
  readonly name: string
  send(m: Email): Promise<void>
}

type Fetch = typeof fetch

export class ResendMailer implements Mailer {
  readonly name = 'resend'
  constructor(private readonly apiKey: string, private readonly from: string, private readonly http: Fetch = fetch, private readonly replyTo?: string) {}

  async send(m: Email) {
    const res = await this.http('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: this.from, to: [m.to], subject: m.subject, text: m.text, ...(this.replyTo ? { reply_to: this.replyTo } : {}) }),
      signal: AbortSignal.timeout(10_000),
    })
    // Never include the response body: it can echo the message, which contains a reset link.
    if (!res.ok) throw new Error(`Email provider returned HTTP ${res.status}`)
  }
}

export class OutboxMailer implements Mailer {
  readonly name = 'outbox'
  async send(m: Email) {
    await writeOutbox(m)
  }
}

let override: Mailer | null | undefined

/** For tests: force a mailer, or null for "none configured". */
export function setMailerForTests(m: Mailer | null | undefined) {
  override = m
}

export function getMailer(): Mailer | null {
  if (override !== undefined) return override
  const e = env()
  if (e.RESEND_API_KEY && e.EMAIL_FROM) return new ResendMailer(e.RESEND_API_KEY, e.EMAIL_FROM, fetch, e.EMAIL_REPLY_TO)
  // EMAIL_OUTBOX lets the localhost e2e suite (a production build) use the outbox too.
  return e.NODE_ENV !== 'production' || e.EMAIL_OUTBOX ? new OutboxMailer() : null
}

export function passwordResetEmail(to: string, link: string): Email {
  return {
    to,
    subject: 'Reset your Globetunity password',
    text: [
      'Someone asked to reset the password for this Globetunity account.',
      '',
      `To choose a new password, open this link within 60 minutes:`,
      link,
      '',
      'The link works once. If you did not ask for this, ignore this email; your password has not changed.',
    ].join('\n'),
  }
}
