'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { requireUser } from '@/lib/auth/guards'
import { AppError } from '@/lib/errors'
import { deleteDocument } from '@/lib/services/documents'

export async function deleteDocumentAction(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireUser()
  if (!z.string().min(1).max(40).safeParse(id).success) return { ok: false, error: 'Document not found' }
  try {
    await deleteDocument(user.id, id)
  } catch (e) {
    if (e instanceof AppError) return { ok: false, error: e.message }
    throw e
  }
  revalidatePath('/applications/[id]', 'page')
  return { ok: true }
}
