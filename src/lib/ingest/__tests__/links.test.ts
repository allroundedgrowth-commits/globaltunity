import { describe, it, expect } from 'vitest'
import { classifyLink, combine } from '../links'

type Reply = { status: number; location?: string } | Error
/** Fake fetch: replies by "METHOD url". Records every URL requested. */
function fake(routes: Record<string, Reply>) {
  const seen: string[] = []
  const http = (async (input: URL | string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${input.toString()}`
    seen.push(key)
    const r = routes[key] ?? routes[`* ${input.toString()}`]
    if (!r) throw new Error(`unexpected request ${key}`)
    if (r instanceof Error) throw r
    return new Response(null, { status: r.status, headers: r.location ? { location: r.location } : {} })
  }) as unknown as typeof fetch
  return { http, seen }
}
const dns = Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } })
const timeout = Object.assign(new Error('timed out'), { name: 'TimeoutError' })

describe('classifyLink', () => {
  it('OK for 200, following safe redirects', async () => {
    const { http } = fake({ 'HEAD https://a.example/x': { status: 301, location: 'https://b.example/y' }, 'HEAD https://b.example/y': { status: 200 } })
    expect(await classifyLink('https://a.example/x', http)).toEqual({ status: 'OK', note: 'HTTP 200 after redirect to b.example' })
  })

  it('BROKEN only when GET confirms 404 or 410, or the host does not exist', async () => {
    expect((await classifyLink('https://a.example/gone', fake({ 'HEAD https://a.example/gone': { status: 404 }, 'GET https://a.example/gone': { status: 410 } }).http)).status).toBe('BROKEN')
    expect(await classifyLink('https://nope.example/', fake({ '* https://nope.example/': dns }).http)).toEqual({ status: 'BROKEN', note: 'Host not found' })
  })

  it('HEAD refused or a wrong HEAD 404 is retried with GET', async () => {
    const f = fake({ 'HEAD https://a.example/p': { status: 404 }, 'GET https://a.example/p': { status: 200 } })
    expect((await classifyLink('https://a.example/p', f.http)).status).toBe('OK')
    expect(f.seen).toEqual(['HEAD https://a.example/p', 'GET https://a.example/p'])
    expect((await classifyLink('https://a.example/h', fake({ 'HEAD https://a.example/h': { status: 405 }, 'GET https://a.example/h': { status: 200 } }).http)).status).toBe('OK')
  })

  it('UNSURE for bot blocking, server errors and timeouts, never BROKEN', async () => {
    expect(await classifyLink('https://a.example/b', fake({ 'HEAD https://a.example/b': { status: 403 }, 'GET https://a.example/b': { status: 403 } }).http)).toEqual({ status: 'UNSURE', note: 'HTTP 403; the site may block automated checks' })
    expect((await classifyLink('https://a.example/e', fake({ 'HEAD https://a.example/e': { status: 503 } }).http)).status).toBe('UNSURE')
    expect(await classifyLink('https://a.example/t', fake({ '* https://a.example/t': timeout }).http)).toEqual({ status: 'UNSURE', note: 'No reply within 6 seconds' })
  })

  it('never requests private or non-https addresses, including after a redirect', async () => {
    const f = fake({ 'HEAD https://a.example/r': { status: 302, location: 'http://169.254.169.254/latest/meta-data' } })
    expect((await classifyLink('https://a.example/r', f.http)).status).toBe('UNSURE')
    expect(f.seen).toEqual(['HEAD https://a.example/r'])
    const none = fake({})
    expect(await classifyLink('https://localhost/admin', none.http)).toEqual({ status: 'UNSURE', note: 'Not checked: not a public https address' })
    expect(none.seen).toEqual([])
  })

  it('combines results, worst first', () => {
    const r = combine([{ label: 'Application link', r: { status: 'OK', note: 'HTTP 200' } }, { label: 'Official page', r: { status: 'BROKEN', note: 'Page not found (HTTP 404)' } }])
    expect(r).toEqual({ status: 'BROKEN', note: 'Application link: HTTP 200 · Official page: Page not found (HTTP 404)' })
  })
})
