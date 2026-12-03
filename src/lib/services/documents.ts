// Documents attached to applications (CVs, essays, transcripts). Owner-only.

import { randomUUID } from 'node:crypto'
import type { Prisma } from '@prisma/client'
import prisma from '@/lib/db/client'
import { AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { getFileStore, type FileStore } from '@/lib/storage'
import { entitlementsFor } from '@/lib/entitlements'

export const MAX_BYTES = 4 * 1024 * 1024 // Vercel functions accept request bodies up to 4.5 MB
export const MAX_PER_APPLICATION = 10

/** Extension -> content type, with the file signature each must start with. */
const TYPES: Record<string, { type: string; magic?: number[][] }> = {
  pdf: { type: 'application/pdf', magic: [[0x25, 0x50, 0x44, 0x46, 0x2d]] },
  docx: { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', magic: [[0x50, 0x4b, 0x03, 0x04]] },
  doc: { type: 'application/msword', magic: [[0xd0, 0xcf, 0x11, 0xe0]] },
  odt: { type: 'application/vnd.oasis.opendocument.text', magic: [[0x50, 0x4b, 0x03, 0x04]] },
  png: { type: 'image/png', magic: [[0x89, 0x50, 0x4e, 0x47]] },
  jpg: { type: 'image/jpeg', magic: [[0xff, 0xd8, 0xff]] },
  jpeg: { type: 'image/jpeg', magic: [[0xff, 0xd8, 0xff]] },
  txt: { type: 'text/plain; charset=utf-8' },
}
export const ACCEPT = Object.keys(TYPES).map((e) => `.${e}`).join(',')

export function cleanFileName(name: string) {
  const base = name.split(/[\\/]/).pop() ?? ''
  // eslint-disable-next-line no-control-regex
  const cleaned = base.replace(/[\u0000-\u001f\u007f"<>|*?:]/g, '').trim().slice(-120)
  return cleaned || 'document'
}

/** Returns the stored content type, or throws if the file is not an allowed type or its bytes don't match. */
export function checkFileType(name: string, bytes: Uint8Array): string {
  const ext = name.toLowerCase().split('.').pop() ?? ''
  const t = TYPES[ext]
  if (!t) throw new AppError('VALIDATION', 'Upload a PDF, Word, OpenDocument, text, PNG or JPEG file')
  if (t.magic && !t.magic.some((m) => m.every((b, i) => bytes[i] === b))) {
    throw new AppError('VALIDATION', `This file's contents don't match a .${ext} file`)
  }
  if (!t.magic) {
    if (bytes.includes(0)) throw new AppError('VALIDATION', 'Text files must not contain binary data')
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    } catch {
      throw new AppError('VALIDATION', 'Text files must be UTF-8')
    }
  }
  return t.type
}

function store(): FileStore {
  const s = getFileStore()
  if (!s) throw new AppError('CONFLICT', 'Document uploads are not set up on this site yet')
  return s
}

export const documentsEnabled = () => getFileStore() !== null

export async function listDocuments(userId: string, applicationId: string) {
  return prisma.applicationDocument.findMany({
    where: { userId, applicationId },
    orderBy: { createdAt: 'asc' },
    select: { id: true, name: true, size: true, contentType: true, createdAt: true },
  })
}

export async function uploadDocument(userId: string, applicationId: string, file: { name: string; bytes: Uint8Array }) {
  const s = store()
  if (file.bytes.byteLength === 0) throw new AppError('VALIDATION', 'The file is empty')
  if (file.bytes.byteLength > MAX_BYTES) throw new AppError('VALIDATION', 'Files can be up to 4 MB')
  const name = cleanFileName(file.name)
  const contentType = checkFileType(name, file.bytes)

  const app = await prisma.application.findFirst({ where: { id: applicationId, userId }, select: { id: true } })
  if (!app) throw new AppError('NOT_FOUND', 'Application not found')
  const [count, used, owner] = await Promise.all([
    prisma.applicationDocument.count({ where: { applicationId } }),
    prisma.applicationDocument.aggregate({ where: { userId }, _sum: { size: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { plan: true } }),
  ])
  if (count >= MAX_PER_APPLICATION) throw new AppError('VALIDATION', `An application can have up to ${MAX_PER_APPLICATION} documents`)
  const quota = entitlementsFor(owner?.plan).documentStorageBytes
  if ((used._sum.size ?? 0) + file.bytes.byteLength > quota) {
    throw new AppError('VALIDATION', `You have used your ${Math.round(quota / 1024 / 1024)} MB of document storage. Delete some files first${owner?.plan === 'PRO' ? '' : ', or upgrade to Pro for more'}.`)
  }

  const storageKey = `documents/${userId}/${applicationId}/${randomUUID()}`
  await s.put(storageKey, file.bytes, contentType)
  try {
    return await prisma.applicationDocument.create({
      data: { applicationId, userId, name, contentType, size: file.bytes.byteLength, storageKey },
      select: { id: true, name: true, size: true, contentType: true, createdAt: true },
    })
  } catch (err) {
    await s.del([storageKey]).catch(() => undefined)
    throw err
  }
}

export async function openDocument(userId: string, id: string) {
  const doc = await prisma.applicationDocument.findFirst({ where: { id, userId } })
  if (!doc) return null
  const file = await store().get(doc.storageKey)
  return file ? { doc, file } : null
}

export async function deleteDocument(userId: string, id: string) {
  const doc = await prisma.applicationDocument.findFirst({ where: { id, userId }, select: { id: true, storageKey: true } })
  if (!doc) throw new AppError('NOT_FOUND', 'Document not found')
  await store().del([doc.storageKey])
  await prisma.applicationDocument.delete({ where: { id: doc.id } })
}

/**
 * Deletes stored files before their rows are removed by a cascade (account, application or
 * listing deletion). A storage failure is logged and does not block the deletion.
 */
export async function deleteStoredFiles(where: Prisma.ApplicationDocumentWhereInput) {
  const s = getFileStore()
  if (!s) return
  const keys = (await prisma.applicationDocument.findMany({ where, select: { storageKey: true } })).map((d) => d.storageKey)
  if (!keys.length) return
  try {
    await s.del(keys)
  } catch (err) {
    logger.error('stored document deletion failed', { err: String(err), count: keys.length })
  }
}
