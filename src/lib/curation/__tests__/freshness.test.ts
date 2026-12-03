import { describe, it, expect } from 'vitest'
import { freshnessOf } from '../freshness'
const now = new Date('2026-12-03T00:00:00Z')
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000)

describe('freshnessOf', () => {
  it('marks recent, due and stale source checks', () => {
    expect(freshnessOf({ status: 'ACTIVE', sourceCheckedAt: ago(5), lastVerifiedAt: ago(5), linkStatus: 'OK', linkCheckedAt: ago(5) }, now).label).toBe('Fresh')
    expect(freshnessOf({ status: 'ACTIVE', sourceCheckedAt: ago(45), lastVerifiedAt: ago(45), linkStatus: 'OK', linkCheckedAt: ago(45) }, now).label).toBe('Due for review')
    expect(freshnessOf({ status: 'ACTIVE', sourceCheckedAt: ago(120), lastVerifiedAt: null, linkStatus: null, linkCheckedAt: null }, now).label).toBe('Stale')
  })
  it('marks broken links as a link issue and missing checks stale', () => {
    expect(freshnessOf({ status: 'ACTIVE', sourceCheckedAt: ago(1), linkStatus: 'BROKEN', linkCheckedAt: ago(1) }, now).label).toBe('Link issue')
    expect(freshnessOf({ status: 'ACTIVE', sourceCheckedAt: null }, now).score).toBeLessThan(40)
  })
})
