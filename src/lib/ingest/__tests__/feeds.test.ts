import { describe, it, expect } from 'vitest'
import { checkFeedUrl, fetchFeed, parseFeed, plainText } from '../feeds'

const RSS = `<?xml version="1.0"?><rss version="2.0"><channel><title>T</title>
<item><title>Fellowship &amp; Grant 2027</title><link>https://example.org/fellowship</link><guid>g-1</guid>
<description><![CDATA[<p>Apply <b>now</b>.<script>alert(1)</script></p>]]></description><pubDate>Tue, 01 Dec 2026 10:00:00 GMT</pubDate></item>
<item><title>Insecure</title><link>http://example.org/old</link></item>
<item><title>No guid</title><link>https://example.org/no-guid</link></item>
</channel></rss>`

const ATOM = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>A</title>
<entry><title>Atom Scholarship</title><id>urn:a:1</id><link rel="alternate" href="https://example.org/atom"/><link rel="self" href="https://example.org/self"/>
<summary>Short</summary><updated>2026-11-30T09:00:00Z</updated></entry></feed>`

const RDF = `<?xml version="1.0"?><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/">
<item rdf:about="https://example.org/rdf"><title>RDF Prize</title><link>https://example.org/rdf</link><dc:date>2026-11-29</dc:date></item></rdf:RDF>`

describe('parseFeed', () => {
  it('reads RSS 2.0, keeps https links only, and strips HTML and scripts', () => {
    const items = parseFeed(RSS)
    expect(items.map((i) => i.title)).toEqual(['Fellowship & Grant 2027', 'No guid'])
    expect(items[0]).toMatchObject({ guid: 'g-1', link: 'https://example.org/fellowship', summary: 'Apply now .' })
    expect(items[0].publishedAt?.toISOString()).toBe('2026-12-01T10:00:00.000Z')
    expect(items[1].guid).toBe('https://example.org/no-guid') // falls back to the link
  })

  it('reads Atom (alternate link) and RSS 1.0', () => {
    expect(parseFeed(ATOM)[0]).toMatchObject({ title: 'Atom Scholarship', link: 'https://example.org/atom', guid: 'urn:a:1', summary: 'Short' })
    expect(parseFeed(RDF)[0]).toMatchObject({ title: 'RDF Prize', guid: 'https://example.org/rdf' })
  })

  it('rejects documents that are not feeds', () => {
    expect(() => parseFeed('<html><body>hi</body></html>')).toThrow('Not an RSS or Atom feed')
  })

  it('caps text length', () => {
    expect(plainText('a'.repeat(50), 10)).toHaveLength(10)
  })
})

describe('feed addresses', () => {
  it('allows public https addresses only', () => {
    expect(checkFeedUrl('https://example.org/feed.xml').hostname).toBe('example.org')
    for (const bad of ['http://example.org/feed', 'https://localhost/feed', 'https://127.0.0.1/feed', 'https://[::1]/feed', 'https://10.0.0.5/x', 'https://intranet/feed', 'https://db.internal/x', 'https://user:pw@example.org/x', 'nonsense']) {
      expect(() => checkFeedUrl(bad), bad).toThrow()
    }
  })

  it('checks every redirect and caps the size', async () => {
    const redirectToPrivate = (async () => new Response(null, { status: 302, headers: { location: 'https://169.254.169.254/latest' } })) as unknown as typeof fetch
    await expect(fetchFeed('https://example.org/feed', redirectToPrivate)).rejects.toThrow('not an IP address')
    const huge = (async () => new Response('x'.repeat(1024 * 1024 + 10))) as unknown as typeof fetch
    await expect(fetchFeed('https://example.org/feed', huge)).rejects.toThrow('larger than 1 MB')
    const ok = (async () => new Response(RSS)) as unknown as typeof fetch
    expect(await fetchFeed('https://example.org/feed', ok)).toContain('<rss')
  })
})
