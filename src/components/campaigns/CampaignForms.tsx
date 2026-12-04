'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { createCampaignAction, decideCampaignAction, submitCampaignAction, withdrawCampaignAction } from '@/lib/campaigns/actions'
import type { CampaignQuestion } from '@/lib/services/campaigns'

const Note = ({ ok, text }: { ok: boolean; text: string } | { ok?: undefined; text?: undefined }) => text ? <p role={ok ? 'status' : 'alert'} className={`text-sm ${ok ? 'text-success-700' : 'text-danger-600'}`}>{text}</p> : null

type DraftQuestion = Omit<CampaignQuestion, 'id'>
export function CampaignSetupForm({ organizationSlug, opportunities }: { organizationSlug: string; opportunities: { id: string; title: string }[] }) {
  const router = useRouter()
  const [questions, setQuestions] = useState<DraftQuestion[]>([{ label: '', type: 'LONG_TEXT', required: true }])
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  const update = (i: number, q: DraftQuestion) => setQuestions((all) => all.map((v, n) => n === i ? q : v))
  return (
    <form className="space-y-5" onSubmit={(e) => {
      e.preventDefault(); setMessage(null)
      const fd = new FormData(e.currentTarget)
      const opens = String(fd.get('opensAt')), closes = String(fd.get('closesAt'))
      start(async () => {
        const r = await createCampaignAction(organizationSlug, {
          opportunityId: fd.get('opportunityId'), title: fd.get('title'), instructions: fd.get('instructions'),
          opensAt: `${opens}T00:00:00Z`, closesAt: `${closes}T23:59:59Z`, questions: questions.filter((q) => q.label.trim()),
        })
        if (r.ok && r.id) router.push(`/organizations/${organizationSlug}/campaigns/${r.id}`)
        else setMessage({ ok: false, text: r.ok ? 'Campaign created' : r.error })
      })
    }}>
      <div><label htmlFor="campaign-opportunity" className="label">Verified opportunity</label><select id="campaign-opportunity" name="opportunityId" className="input" required><option value="">Choose a listing</option>{opportunities.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}</select></div>
      <div><label htmlFor="campaign-title" className="label">Application campaign title</label><input id="campaign-title" name="title" className="input" maxLength={160} required /></div>
      <div><label htmlFor="campaign-instructions" className="label">Instructions for applicants</label><textarea id="campaign-instructions" name="instructions" className="input min-h-28" maxLength={4000} /></div>
      <div className="grid gap-3 sm:grid-cols-2"><div><label htmlFor="campaign-opens" className="label">Applications open (UTC date)</label><input id="campaign-opens" name="opensAt" type="date" className="input" required /></div><div><label htmlFor="campaign-closes" className="label">Applications close (UTC date)</label><input id="campaign-closes" name="closesAt" type="date" className="input" required /></div></div><p className="text-xs text-surface-500">The campaign opens at 00:00 UTC and includes the full closing date through 23:59 UTC.</p>
      <fieldset className="space-y-3"><legend className="font-semibold text-surface-900">Custom questions</legend><p className="text-sm text-surface-600">Ask only what is necessary to assess this opportunity. Questions are frozen after payment. Files and sensitive-document requests are not supported.</p>
        {questions.map((q, i) => <div key={i} className="grid gap-2 rounded-lg border border-surface-200 p-3 sm:grid-cols-[1fr_10rem_auto_auto] sm:items-end"><div><label htmlFor={`q-${i}`} className="label">Question {i + 1}</label><input id={`q-${i}`} className="input" value={q.label} maxLength={200} onChange={(e) => update(i, { ...q, label: e.target.value })} /></div><div><label htmlFor={`qt-${i}`} className="label">Answer type</label><select id={`qt-${i}`} className="input" value={q.type} onChange={(e) => update(i, { ...q, type: e.target.value as DraftQuestion['type'] })}><option value="SHORT_TEXT">Short text</option><option value="LONG_TEXT">Long text</option><option value="YES_NO">Yes / no</option></select></div><label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={q.required} onChange={(e) => update(i, { ...q, required: e.target.checked })} />Required</label><Button type="button" variant="ghost" size="sm" disabled={questions.length === 1} onClick={() => setQuestions((all) => all.filter((_, n) => n !== i))}>Remove</Button></div>)}
        <Button type="button" variant="secondary" size="sm" disabled={questions.length >= 10} onClick={() => setQuestions((q) => [...q, { label: '', type: 'SHORT_TEXT', required: false }])}>Add question</Button>
      </fieldset>
      {message && <Note {...message} />}
      <Button type="submit" loading={pending}>Create campaign draft</Button>
    </form>
  )
}

export function CampaignApplicationForm({ campaignId, questions }: { campaignId: string; questions: CampaignQuestion[] }) {
  const router = useRouter(); const [values, setValues] = useState<Record<string, string | boolean>>({}); const [consent, setConsent] = useState(false); const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null); const [pending, start] = useTransition()
  return <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await submitCampaignAction(campaignId, values, consent); if (r.ok && r.id) router.push(`/campaign-applications/${r.id}`); else setMessage({ ok: false, text: r.ok ? 'Submitted' : r.error }) }) }}>
    {questions.map((q) => <div key={q.id}><label htmlFor={q.id} className="label">{q.label}{q.required ? ' *' : ''}</label>{q.type === 'LONG_TEXT' ? <textarea id={q.id} className="input min-h-32" maxLength={4000} required={q.required} value={String(values[q.id] ?? '')} onChange={(e) => setValues({ ...values, [q.id]: e.target.value })} /> : q.type === 'YES_NO' ? <select id={q.id} className="input" required={q.required} value={values[q.id] === true ? 'yes' : values[q.id] === false ? 'no' : ''} onChange={(e) => setValues((current) => { const next = { ...current }; if (!e.target.value) delete next[q.id]; else next[q.id] = e.target.value === 'yes'; return next })}><option value="">Choose</option><option value="yes">Yes</option><option value="no">No</option></select> : <input id={q.id} className="input" maxLength={500} required={q.required} value={String(values[q.id] ?? '')} onChange={(e) => setValues({ ...values, [q.id]: e.target.value })} />}</div>)}
    <label className="flex items-start gap-2 rounded-lg border border-surface-200 p-3 text-sm text-surface-700"><input type="checkbox" className="mt-1" checked={consent} onChange={(e) => setConsent(e.target.checked)} />I consent to this organisation receiving my name, email, these answers and an eligibility summary for this application. Globetunity will erase the answers 180 days after the campaign closes. I can withdraw earlier.</label>
    {message && <Note {...message} />}<Button type="submit" loading={pending} disabled={!consent}>Submit application</Button>
  </form>
}

export function CampaignDecision({ campaignId, submissionId, current }: { campaignId: string; submissionId: string; current: string }) {
  const router = useRouter(); const [status, setStatus] = useState(current === 'SUBMITTED' ? 'IN_REVIEW' : current); const [note, setNote] = useState(''); const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null); const [pending, start] = useTransition()
  return <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await decideCampaignAction(campaignId, submissionId, status, note); setMessage({ ok: r.ok, text: r.ok ? r.message ?? 'Saved' : r.error }); if (r.ok) router.refresh() }) }}><div><label htmlFor={`decision-${submissionId}`} className="sr-only">Decision</label><select id={`decision-${submissionId}`} className="input py-1.5" value={status} onChange={(e) => setStatus(e.target.value)}><option value="IN_REVIEW">In review</option><option value="SHORTLISTED">Shortlisted</option><option value="DECLINED">Declined</option></select></div><div><label htmlFor={`note-${submissionId}`} className="sr-only">Decision note</label><input id={`note-${submissionId}`} className="input py-1.5" placeholder="Message to applicant (optional)" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /></div><Button type="submit" size="sm" loading={pending}>Save</Button>{message && <Note {...message} />}</form>
}

export function WithdrawCampaignApplication({ submissionId }: { submissionId: string }) {
  const router = useRouter(); const [pending, start] = useTransition(); const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  return <div><Button variant="danger" loading={pending} onClick={() => { if (!confirm('Withdraw this application? Your answers will be erased immediately.')) return; start(async () => { const r = await withdrawCampaignAction(submissionId); setMessage({ ok: r.ok, text: r.ok ? r.message ?? 'Withdrawn' : r.error }); if (r.ok) router.refresh() }) }}>Withdraw and erase my answers</Button>{message && <Note {...message} />}</div>
}
