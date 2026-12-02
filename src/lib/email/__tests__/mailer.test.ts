import { describe, it, expect } from 'vitest'
import { passwordResetEmail, ResendMailer } from '../mailer'
import { parseEnv } from '@/lib/env'

describe('ResendMailer', () => {
  it('posts the message with bearer auth', async () => {
    const calls: { url: string; init: RequestInit }[] = []
    const fake = (async (url: string, init: RequestInit) => {
      calls.push({ url, init })
      return new Response('{"id":"x"}', { status: 200 })
    }) as unknown as typeof fetch
    await new ResendMailer('re_key', 'Globetunity <no-reply@g.example>', fake).send({ to: 'a@b.c', subject: 'S', text: 'T' })
    expect(calls[0].url).toBe('https://api.resend.com/emails')
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe('Bearer re_key')
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ from: 'Globetunity <no-reply@g.example>', to: ['a@b.c'], subject: 'S', text: 'T' })
  })

  it('adds reply_to when configured', async () => {
    let body = ''
    const fake = (async (_u: string, init: RequestInit) => { body = String(init.body); return new Response('{}', { status: 200 }) }) as unknown as typeof fetch
    await new ResendMailer('k', 'Globetunity <onboarding@resend.dev>', fake, 'owner@gmail.com').send({ to: 'a@b.c', subject: 'S', text: 'T' })
    expect(JSON.parse(body).reply_to).toBe('owner@gmail.com')
  })

  it('throws on provider errors without echoing the response body', async () => {
    const fake = (async () => new Response('the message contained https://secret-link', { status: 422 })) as unknown as typeof fetch
    await expect(new ResendMailer('k', 'f@g.example', fake).send({ to: 'a@b.c', subject: 'S', text: 'T' })).rejects.toThrow(/^Email provider returned HTTP 422$/)
  })
})

describe('passwordResetEmail', () => {
  it('contains the link and expiry, nothing else about the account', () => {
    const m = passwordResetEmail('a@b.c', 'https://g.example/auth/reset-password?token=abc')
    expect(m.text).toContain('https://g.example/auth/reset-password?token=abc')
    expect(m.text).toMatch(/60 minutes/)
    expect(m.text).not.toMatch(/password:/i)
  })
})

describe('email env', () => {
  it('refuses the outbox override off localhost', () => {
    const base = { DATABASE_URL: 'file:x', AUTH_SECRET: 'x'.repeat(32) }
    expect(() => parseEnv({ ...base, EMAIL_OUTBOX: 'true', NEXT_PUBLIC_APP_URL: 'https://g.example' })).toThrow(/local tests only/)
  })
  it('requires the key and sender together', () => {
    const base = { DATABASE_URL: 'file:x', AUTH_SECRET: 'x'.repeat(32) }
    expect(() => parseEnv({ ...base, RESEND_API_KEY: 're_x' })).toThrow(/together/)
    expect(parseEnv({ ...base, RESEND_API_KEY: 're_x', EMAIL_FROM: 'a@b.c' }).EMAIL_FROM).toBe('a@b.c')
  })
})
