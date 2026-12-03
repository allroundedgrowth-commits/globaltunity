'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { addMemberAction, createOrganizationAction, deleteOrganizationAction, removeMemberAction, setOrganizationVerifiedAction, updateOrganizationAction } from '@/lib/organizations/actions'

type Msg = { ok: boolean; text: string } | null
const Note = ({ m }: { m: Msg }) => (m ? <p role={m.ok ? 'status' : 'alert'} className={`text-sm ${m.ok ? 'text-success-700' : 'text-danger-600'}`}>{m.text}</p> : null)

export function OrgDetailsForm({ id, initial }: { id?: string; initial?: { name: string; website: string; description: string } }) {
  const router = useRouter()
  const [v, setV] = useState(initial ?? { name: '', website: 'https://', description: '' })
  const [msg, setMsg] = useState<Msg>(null)
  const [pending, start] = useTransition()
  const prefix = id ? 'org-edit' : 'org-new'
  return (
    <form className="space-y-3" onSubmit={(e) => {
      e.preventDefault()
      setMsg(null)
      start(async () => {
        const r = id ? await updateOrganizationAction(id, v) : await createOrganizationAction(v)
        if (!r.ok) return setMsg({ ok: false, text: r.error })
        if (!id && r.slug) router.push(`/organizations/${r.slug}/manage`)
        else { setMsg({ ok: true, text: r.message ?? 'Saved.' }); router.refresh() }
      })
    }}>
      <div>
        <label htmlFor={`${prefix}-name`} className="label">Organisation name</label>
        <input id={`${prefix}-name`} className="input" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={120} required />
      </div>
      <div>
        <label htmlFor={`${prefix}-website`} className="label">Official website</label>
        <input id={`${prefix}-website`} className="input" type="url" value={v.website} onChange={(e) => setV({ ...v, website: e.target.value })} maxLength={300} required />
      </div>
      <div>
        <label htmlFor={`${prefix}-desc`} className="label">About (optional)</label>
        <textarea id={`${prefix}-desc`} className="input min-h-24" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} maxLength={2000} />
      </div>
      <Note m={msg} />
      <Button type="submit" loading={pending}>{id ? 'Save' : 'Create organisation'}</Button>
    </form>
  )
}

export function MemberControls({ orgId, members, isOwner, myId }: { orgId: string; members: { userId: string; role: string; name: string | null; email: string }[]; isOwner: boolean; myId: string }) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState<Msg>(null)
  const [pending, start] = useTransition()
  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>, after?: () => void) => start(async () => {
    const r = await fn()
    setMsg(r.ok ? { ok: true, text: r.message ?? 'Done.' } : { ok: false, text: r.error ?? 'Failed' })
    if (r.ok) { after?.(); router.refresh() }
  })
  return (
    <div className="space-y-4">
      <ul className="divide-y divide-surface-100" aria-label="Members">
        {members.map((m) => (
          <li key={m.userId} className="flex items-center gap-3 py-2 text-sm">
            <span className="flex-1 min-w-0 truncate">{m.name ?? m.email} <span className="text-surface-500">{m.email}</span></span>
            <span className="text-xs text-surface-500">{m.role === 'OWNER' ? 'Owner' : 'Member'}</span>
            {m.role !== 'OWNER' && (isOwner || m.userId === myId) && (
              <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => removeMemberAction(orgId, m.userId), m.userId === myId ? () => router.push('/organizations') : undefined)}>
                {m.userId === myId ? 'Leave' : `Remove ${m.name ?? m.email}`}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {isOwner && (
        <form className="flex flex-wrap gap-2 items-end" onSubmit={(e) => { e.preventDefault(); run(() => addMemberAction(orgId, email), () => setEmail('')) }}>
          <div className="flex-1 min-w-[14rem]">
            <label htmlFor="member-email" className="label">Add a member by email</label>
            <input id="member-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <Button type="submit" variant="secondary" loading={pending}>Add member</Button>
        </form>
      )}
      <Note m={msg} />
    </div>
  )
}

export function DeleteOrganization({ orgId, name }: { orgId: string; name: string }) {
  const router = useRouter()
  const [confirm, setConfirm] = useState('')
  const [msg, setMsg] = useState<Msg>(null)
  const [pending, start] = useTransition()
  return (
    <form className="space-y-3" onSubmit={(e) => {
      e.preventDefault()
      start(async () => {
        const r = await deleteOrganizationAction(orgId)
        if (r.ok) router.push('/organizations')
        else setMsg({ ok: false, text: r.error })
      })
    }}>
      <p className="text-sm text-surface-600">Deletes the organisation page and its member list. Published listings stay on Globetunity without the organisation link.</p>
      <div>
        <label htmlFor="org-del" className="label">Type the organisation name to confirm</label>
        <input id="org-del" className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
      </div>
      <Note m={msg} />
      <Button type="submit" variant="danger" loading={pending} disabled={confirm !== name}>Delete organisation</Button>
    </form>
  )
}

export function VerifyOrganizationButton({ id, verified, name }: { id: string; verified: boolean; name: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [err, setErr] = useState<string | null>(null)
  return (
    <>
      <Button size="sm" variant={verified ? 'secondary' : 'primary'} loading={pending}
        onClick={() => start(async () => { const r = await setOrganizationVerifiedAction(id, !verified); if (r.ok) router.refresh(); else setErr(r.error) })}>
        {verified ? `Remove verification from ${name}` : `Verify ${name}`}
      </Button>
      {err && <p role="alert" className="text-xs text-danger-600">{err}</p>}
    </>
  )
}
