import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { env } from '@/lib/env'
import { AppError } from '@/lib/errors'
import { rateLimit } from '@/lib/rate-limit'
import { MAX_BYTES, uploadDocument } from '@/lib/services/documents'

export const dynamic = 'force-dynamic'

const fail = (status: number, error: string) => NextResponse.json({ error }, { status })

/** Upload one document to the signed-in user's application (multipart field "file"). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  // Same-origin only: the session cookie is SameSite=Lax, and this also blocks other sites' scripts.
  const origin = req.headers.get('origin')
  if (!origin || origin !== new URL(env().NEXT_PUBLIC_APP_URL).origin) return fail(403, 'Cross-site upload refused')

  const session = await auth()
  if (!session?.user?.id) return fail(401, 'Sign in again')
  if (!(await rateLimit(`upload:${session.user.id}`, 30, 60 * 60 * 1000)).ok) return fail(429, 'Too many uploads. Try again in an hour.')
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES + 64 * 1024) return fail(413, 'Files can be up to 4 MB')

  const { id } = await params
  let form: FormData
  try {
    form = await req.formData()
  } catch {
    return fail(400, 'Choose a file to upload')
  }
  const file = form.get('file')
  if (!(file instanceof File)) return fail(400, 'Choose a file to upload')
  try {
    const doc = await uploadDocument(session.user.id, id, { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) })
    return NextResponse.json({ document: doc }, { status: 201 })
  } catch (e) {
    if (e instanceof AppError) return fail(e.status, e.message)
    throw e
  }
}
