'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { FileText, Trash2, Download } from 'lucide-react'
import { deleteDocumentAction } from '@/lib/applications/document-actions'

export interface DocItem {
  id: string
  name: string
  size: number
}

const kb = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`)

export function ApplicationDocuments({ applicationId, documents, enabled, accept }: { applicationId: string; documents: DocItem[]; enabled: boolean; accept: string }) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [pending, start] = useTransition()

  async function upload(file: File) {
    setError(null)
    setStatus(null)
    const body = new FormData()
    body.append('file', file)
    const res = await fetch(`/api/applications/${applicationId}/documents`, { method: 'POST', body })
    if (res.ok) {
      setStatus(`Uploaded ${file.name}.`)
      router.refresh()
    } else {
      setError(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Upload failed. Try again.')
    }
    if (input.current) input.current.value = ''
  }

  return (
    <section className="card p-5 mt-5" aria-labelledby="docs-heading">
      <h2 id="docs-heading" className="font-semibold text-surface-900 mb-1">Documents</h2>
      <p className="text-sm text-surface-500 mb-4">Keep your CV, essays and transcripts with this application. Only you can see them.</p>

      {documents.length > 0 ? (
        <ul className="divide-y divide-surface-100 mb-4" aria-label="Your documents">
          {documents.map((d) => (
            <li key={d.id} className="flex items-center gap-3 py-2 text-sm">
              <FileText size={16} className="text-surface-400 shrink-0" aria-hidden />
              <span className="flex-1 min-w-0 truncate text-surface-800">{d.name}</span>
              <span className="text-xs text-surface-500">{kb(d.size)}</span>
              <a href={`/api/documents/${d.id}`} className="p-1.5 rounded hover:bg-surface-100 text-surface-600" aria-label={`Download ${d.name}`}>
                <Download size={15} aria-hidden />
              </a>
              <button type="button" className="p-1.5 rounded hover:bg-danger-50 text-danger-600" aria-label={`Delete ${d.name}`} disabled={pending}
                onClick={() => start(async () => {
                  setError(null)
                  const r = await deleteDocumentAction(d.id)
                  if (r.ok) { setStatus(`Deleted ${d.name}.`); router.refresh() } else setError(r.error)
                })}>
                <Trash2 size={15} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-surface-600 mb-4">No documents yet.</p>
      )}

      {enabled ? (
        <div>
          <label htmlFor="doc-file" className="label">Add a document</label>
          <input id="doc-file" ref={input} type="file" accept={accept} className="block w-full text-sm text-surface-700 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-brand-700"
            aria-describedby="doc-hint" disabled={pending}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) start(() => upload(f)) }} />
          <p id="doc-hint" className="mt-1 text-xs text-surface-500">PDF, Word, OpenDocument, text, PNG or JPEG. Up to 4 MB each, 10 per application, 50 MB in total.</p>
          {pending && <p className="mt-2 text-sm text-surface-600">Working…</p>}
        </div>
      ) : (
        <p className="text-sm text-surface-600">Document uploads are not set up on this site yet.</p>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-danger-600">{error}</p>}
      {status && <p role="status" className="mt-2 text-sm text-success-700">{status}</p>}
    </section>
  )
}
