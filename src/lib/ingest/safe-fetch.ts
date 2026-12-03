// fetch for outside URLs (feeds, link checks) that can only reach the public internet.
// Host names are checked as text by checkFeedUrl; this also checks the IP address each
// connection actually uses, so a public name that resolves to a private address is refused.
// Because the check runs inside the connection's own DNS lookup, a second DNS answer cannot
// swap in a different address after the check.

import { lookup as dnsLookup, type LookupAddress } from 'node:dns'
import { isIP } from 'node:net'
import { Agent, fetch as undiciFetch } from 'undici'

function v4Private(ip: string) {
  const [a, b] = ip.split('.').map(Number)
  return (
    a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
    (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || a >= 224 // reserved, benchmarking, multicast and above
  )
}

/** True for loopback, private, link-local, CGNAT, unique-local, multicast and reserved addresses (IPv4 and IPv6). */
export function isPrivateAddress(ip: string): boolean {
  const kind = isIP(ip)
  if (kind === 4) return v4Private(ip)
  if (kind !== 6) return true
  const s = ip.toLowerCase()
  const mapped = /^(?:0*:)*:?ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(s) ?? /^::(\d+\.\d+\.\d+\.\d+)$/.exec(s)
  if (mapped) return v4Private(mapped[1])
  const hexMapped = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(s)
  if (hexMapped) {
    const n = (parseInt(hexMapped[1], 16) << 16) | parseInt(hexMapped[2], 16)
    return v4Private([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.'))
  }
  return s === '::' || s === '::1' || /^f[cd]/.test(s) || /^fe[89ab]/.test(s) || /^ff/.test(s) || s.startsWith('64:ff9b:') || s.startsWith('2001:db8')
}

type LookupCb = (err: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void
type Resolve = (host: string, opts: { all: true }, cb: (err: NodeJS.ErrnoException | null, addrs: LookupAddress[]) => void) => void

/** A dns.lookup replacement that fails when any resolved address is private. */
export function publicOnlyLookup(resolve: Resolve = dnsLookup as unknown as Resolve) {
  return (host: string, options: { all?: boolean } | number | undefined, cb: LookupCb) => {
    resolve(host, { all: true }, (err, addrs) => {
      if (err) return cb(err, [])
      const bad = addrs.find((a) => isPrivateAddress(a.address))
      if (!addrs.length || bad) {
        const e = Object.assign(new Error(`Refused: ${host} resolves to a non-public address`), { code: 'EPRIVATEADDR' })
        return cb(e, [])
      }
      if (typeof options === 'object' && options?.all) return cb(null, addrs)
      cb(null, addrs[0].address, addrs[0].family)
    })
  }
}

let agent: Agent | undefined
const publicAgent = () => (agent ??= new Agent({ connect: { lookup: publicOnlyLookup() as never }, connections: 10 }))

/** Drop-in for fetch, restricted to public addresses. */
export const safeFetch = ((input: URL | string, init?: RequestInit) =>
  undiciFetch(input, { ...(init as object), dispatcher: publicAgent() } as never)) as unknown as typeof fetch
