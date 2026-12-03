import { auth } from '@/lib/auth'
import { openDocument } from '@/lib/services/documents'

export const dynamic = 'force-dynamic'

/** Download a document. Only its owner can; anyone else gets 404, as if it did not exist. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return new Response('Not found', { status: 404 })
  const { id } = await params
  const r = await openDocument(session.user.id, id)
  if (!r) return new Response('Not found', { status: 404 })
  // ASCII fallback plus RFC 5987 UTF-8 name.
  const ascii = r.doc.name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_')
  return new Response(r.file.body as BodyInit, {
    headers: {
      'Content-Type': r.doc.contentType,
      'Content-Disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(r.doc.name)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  })
}
