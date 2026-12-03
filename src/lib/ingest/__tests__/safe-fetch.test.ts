import { describe, it, expect } from 'vitest'
import { isPrivateAddress, publicOnlyLookup } from '../safe-fetch'
import { checkFeedUrl } from '../feeds'

describe('isPrivateAddress', () => {
  it('flags private, loopback, link-local, CGNAT, reserved and IPv6 equivalents', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '255.255.255.255',
      '::1', '::', 'fc00::1', 'fd12:3456::1', 'fe80::1', 'ff02::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:a9fe:a9fe', '64:ff9b::a00:1', 'not-an-ip']) {
      expect(isPrivateAddress(ip), ip).toBe(true)
    }
  })
  it('allows public addresses', () => {
    for (const ip of ['8.8.8.8', '172.32.0.1', '100.128.0.1', '151.101.1.69', '2606:4700::6810:84e5', '::ffff:8.8.8.8']) expect(isPrivateAddress(ip), ip).toBe(false)
  })
})

describe('publicOnlyLookup', () => {
  const resolver = (map: Record<string, string[]>) =>
    ((host: string, _o: unknown, cb: (e: NodeJS.ErrnoException | null, a: { address: string; family: number }[]) => void) =>
      cb(null, (map[host] ?? []).map((address) => ({ address, family: address.includes(':') ? 6 : 4 })))) as never
  const run = (host: string, map: Record<string, string[]>, all = false) =>
    new Promise<{ err: (Error & { code?: string }) | null; addr: unknown }>((res) => publicOnlyLookup(resolver(map))(host, { all }, (err, addr) => res({ err, addr })))

  it('refuses a public-looking name that resolves to a private address', async () => {
    const r = await run('127.0.0.1.nip.io', { '127.0.0.1.nip.io': ['127.0.0.1'] })
    expect(r.err?.code).toBe('EPRIVATEADDR')
  })
  it('refuses when any of several answers is private', async () => {
    expect((await run('mixed.example', { 'mixed.example': ['8.8.8.8', '10.0.0.1'] })).err?.code).toBe('EPRIVATEADDR')
  })
  it('passes public answers through in both callback shapes', async () => {
    expect(await run('ok.example', { 'ok.example': ['8.8.8.8'] })).toEqual({ err: null, addr: '8.8.8.8' })
    expect((await run('ok.example', { 'ok.example': ['8.8.8.8'] }, true)).addr).toEqual([{ address: '8.8.8.8', family: 4 }])
  })
})

describe('checkFeedUrl', () => {
  it('treats a trailing dot as the same host, and allows only the standard port', () => {
    for (const bad of ['https://localhost./', 'https://foo.localhost./', 'https://metadata.google.internal./', 'https://example.com:6379/', 'https://example.com:8443/']) {
      expect(() => checkFeedUrl(bad), bad).toThrow()
    }
    expect(checkFeedUrl('https://example.com:443/feed').hostname).toBe('example.com')
  })
})
