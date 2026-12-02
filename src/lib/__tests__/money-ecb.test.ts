import { describe, it, expect } from 'vitest'
import { crossRate, parseEcbXml, usdEquivalent } from '../money-ecb'

// Shape of the real feed (rates from 2026-12-02).
const XML = `<?xml version="1.0" encoding="UTF-8"?>
<gesmes:Envelope><Cube><Cube time='2026-12-02'>
  <Cube currency='USD' rate='1.0856'/>
  <Cube currency='SEK' rate='11.2280'/>
  <Cube currency='NZD' rate='2.0022'/>
</Cube></Cube></gesmes:Envelope>`

describe('ECB rates', () => {
  const r = parseEcbXml(XML)!

  it('parses the date and rates, with EUR as 1', () => {
    expect(r.date).toBe('2026-12-02')
    expect(r.rates).toEqual({ EUR: 1, USD: 1.0856, SEK: 11.228, NZD: 2.0022 })
  })

  it('rejects responses without a date or rates', () => {
    expect(parseEcbXml('<html>maintenance</html>')).toBeNull()
    expect(parseEcbXml("<Cube time='2026-12-02'></Cube>")).toBeNull()
  })

  it('computes cross rates through EUR', () => {
    expect(crossRate(r, 'EUR', 'USD')).toBeCloseTo(1.0856, 6)
    expect(crossRate(r, 'SEK', 'USD')).toBeCloseTo(1.0856 / 11.228, 9)
    expect(crossRate(r, 'KES', 'USD')).toBeNull() // not published by the ECB
  })

  it('gives an approximate dollar figure only when a rate exists', async () => {
    const load = async () => r
    const sek = await usdEquivalent(12000, 'SEK', load)
    expect(sek?.rateDate).toBe('2026-12-02')
    expect(Math.round(sek!.amount)).toBe(1160)
    expect(await usdEquivalent(1000, 'USD', load)).toBeNull()
    expect(await usdEquivalent(1000, 'KES', load)).toBeNull()
    expect(await usdEquivalent(1000, 'EUR', async () => null)).toBeNull()
  })
})
