import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { offsetMinutes, utcToZoned, zonedToUtc } from '../time'

describe('zonedToUtc', () => {
  it.each([
    ['2026-12-08T23:59', 'Europe/London', '2026-12-08T23:59:00.000Z'], // GMT in winter
    ['2026-07-01T23:59', 'Europe/London', '2026-07-01T22:59:00.000Z'], // BST in summer
    ['2026-12-04T12:00', 'America/Chicago', '2026-12-04T18:00:00.000Z'], // Leaders Africa deadline
    ['2026-12-08T23:59', 'Asia/Kolkata', '2026-12-08T18:29:00.000Z'], // half-hour offset
    ['2026-12-08T23:59', 'Asia/Kathmandu', '2026-12-08T18:14:00.000Z'], // 45-minute offset
    ['2026-12-08T23:59', 'Pacific/Kiritimati', '2026-12-08T09:59:00.000Z'], // UTC+14
  ])('%s in %s -> %s', (local, tz, iso) => {
    expect(zonedToUtc(local, tz).toISOString()).toBe(iso)
  })

  it('handles the US spring-forward gap without throwing', () => {
    expect(zonedToUtc('2026-03-08T02:30', 'America/New_York').toISOString()).toBe('2026-03-08T07:30:00.000Z')
  })

  it('round-trips with utcToZoned for any instant and zone', () => {
    const tz = fc.constantFrom('Europe/London', 'America/Sao_Paulo', 'Asia/Kolkata', 'Africa/Lagos', 'Australia/Adelaide', 'Pacific/Auckland')
    const minute = fc.integer({ min: Date.UTC(2020, 0, 1) / 60000, max: Date.UTC(2030, 0, 1) / 60000 }).map((m) => new Date(m * 60000))
    fc.assert(fc.property(minute, tz, (at, zone) => {
      // Wall times repeated in the autumn fall-back hour are ambiguous; only require the wall time to match.
      expect(utcToZoned(zonedToUtc(utcToZoned(at, zone), zone), zone)).toBe(utcToZoned(at, zone))
    }))
  })

  it('reports offsets', () => {
    expect(offsetMinutes('Asia/Kolkata', new Date('2026-01-01T00:00:00Z'))).toBe(330)
    expect(offsetMinutes('UTC', new Date())).toBe(0)
  })
})
