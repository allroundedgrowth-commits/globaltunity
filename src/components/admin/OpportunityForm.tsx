'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { createOpportunityAction, submitOpportunityAction, updateOpportunityAction } from '@/lib/admin/actions'
import { formToInput, type AdminForm } from '@/lib/admin/form'
import { EDUCATION_LEVEL_LABELS, FUNDING_TYPE_LABELS, APPLICATION_CYCLE_LABELS } from '@/types'

interface Props {
  id: string | null
  initial: AdminForm
  categories: { slug: string; name: string }[]
  /** 'submit' = public submission: no checking status or featuring, goes to the review queue. */
  mode?: 'admin' | 'submit'
  /** Organisations the submitter belongs to; they may submit on behalf of one. */
  organizations?: { id: string; name: string }[]
  defaultOrganizationId?: string
}

type Field = { name: string; label: string; type?: 'text' | 'textarea' | 'number' | 'url' | 'date' | 'datetime-local'; hint?: string; options?: [string, string][]; required?: boolean }

const LEVELS = Object.entries(EDUCATION_LEVEL_LABELS) as [string, string][]

export function OpportunityForm({ id, initial, categories, mode = 'admin', organizations = [], defaultOrganizationId = '' }: Props) {
  const [submitterRole, setSubmitterRole] = useState('')
  const [organizationId, setOrganizationId] = useState(defaultOrganizationId)
  const router = useRouter()
  const [v, setV] = useState<AdminForm>(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()

  const sections: { title: string; fields: Field[] }[] = [
    { title: 'Basics', fields: [
      { name: 'title', label: 'Title', required: true },
      { name: 'providerName', label: 'Provider', required: true },
      { name: 'providerUrl', label: 'Provider website', type: 'url' },
      { name: 'category', label: 'Type', options: categories.map((c) => [c.slug, c.name]), required: true },
      { name: 'shortDescription', label: 'Short description', type: 'textarea', required: true },
      { name: 'fullDescription', label: 'Full description', type: 'textarea', required: true },
      { name: 'benefits', label: 'Benefits', type: 'textarea' },
    ] },
    { title: 'Funding', fields: [
      { name: 'fundingType', label: 'Funding type', options: Object.entries(FUNDING_TYPE_LABELS) as [string, string][] },
      { name: 'fundingAmount', label: 'Amount', type: 'number', hint: 'Only if stated by the source' },
      { name: 'fundingCurrency', label: 'Currency (ISO code)', hint: 'e.g. USD, EUR, INR' },
      { name: 'fundingDetails', label: 'Funding details', type: 'textarea' },
    ] },
    { title: 'Eligibility', fields: [
      { name: 'eligibleCountries', label: 'Eligible countries of residence', hint: 'ISO codes separated by commas, or ALL. Leave empty if the source does not say.' },
      { name: 'eligibleCitizenship', label: 'Eligible citizenships', hint: 'ISO codes. Leave empty if no citizenship rule.' },
      { name: 'countryMatch', label: 'How country lists combine', options: [['ALL_LISTED', 'Every stated list must match'], ['ANY_LISTED', 'Residence OR citizenship is enough']] },
      { name: 'excludedCountries', label: 'Residents excluded', hint: 'ISO codes' },
      { name: 'excludedCitizenship', label: 'Citizens excluded', hint: 'ISO codes' },
      { name: 'minEducationLevel', label: 'Minimum education', options: LEVELS },
      { name: 'maxEducationLevel', label: 'Maximum education', options: LEVELS },
      { name: 'requiredFields', label: 'Academic fields', hint: 'Comma separated. Empty = any field.' },
      { name: 'minAge', label: 'Minimum age', type: 'number' },
      { name: 'maxAge', label: 'Maximum age', type: 'number' },
      { name: 'minExperience', label: 'Minimum years of experience', type: 'number' },
      { name: 'gpaRequirement', label: 'Minimum grade', type: 'number' },
      { name: 'gpaScale', label: 'Grade scale', type: 'number', hint: 'Needed with a minimum grade, e.g. 4 or 100' },
      { name: 'requiredSkills', label: 'Skills', hint: 'Comma separated' },
      { name: 'eligibilityNotes', label: 'Eligibility notes (not machine-checked)', type: 'textarea' },
      { name: 'otherRequirements', label: 'Other conditions', type: 'textarea' },
    ] },
    { title: 'Application', fields: [
      { name: 'applicationUrl', label: 'Official application link', type: 'url', required: true },
      { name: 'officialUrl', label: 'Official programme page', type: 'url' },
      { name: 'applicationRequirements', label: 'What to submit', type: 'textarea', hint: 'Separate items with commas or semicolons; they seed user checklists.' },
      { name: 'applicationCycle', label: 'Round status', options: Object.entries(APPLICATION_CYCLE_LABELS) as [string, string][] },
      { name: 'timeZone', label: 'Provider time zone (IANA)', hint: 'e.g. Europe/London. Dates below are in this zone.' },
      { name: 'openingDate', label: 'Opens', type: 'datetime-local' },
      { name: 'closingDate', label: 'Closes', type: 'datetime-local' },
    ] },
    { title: 'Source', fields: [
      { name: 'sourceUrl', label: 'Source page', type: 'url', hint: 'Required for any deadline, amount or "awaiting review" status' },
      { name: 'sourceOrg', label: 'Source organisation' },
      { name: 'sourceCheckedAt', label: 'Date you checked the source', type: 'date' },
      { name: 'sourceNotes', label: 'What the source said and did not say', type: 'textarea' },
      ...(mode === 'admin' ? [{ name: 'verificationStatus', label: 'Checking status', options: [['UNVERIFIED', 'Not verified'], ['PENDING', 'Checked against source, awaiting review']] as [string, string][], hint: 'Use “Verify” on the edit page to mark as verified.' }] : []),
    ] },
  ]

  const set = (k: string, val: string | boolean) => setV((p) => ({ ...p, [k]: val }))

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setMsg(null)
    start(async () => {
      const input = formToInput(v)
      const r = mode === 'submit' ? await submitOpportunityAction(input, { submitterRole, organizationId })
        : id ? await updateOpportunityAction(id, input) : await createOpportunityAction(input)
      if (r.ok) {
        setErrors({})
        setMsg({ ok: true, text: r.message ?? 'Saved' })
        if (mode === 'submit') setV(initial)
        else if (!id && r.id) router.push(`/admin/opportunities/${r.id}`)
        else router.refresh()
      } else {
        setErrors(r.errors ?? {})
        setMsg({ ok: false, text: r.error })
      }
    })
  }

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      {sections.map((sec) => (
        <fieldset key={sec.title} className="card p-5">
          <legend className="font-semibold text-surface-900 px-1">{sec.title}</legend>
          <div className="grid md:grid-cols-2 gap-4 mt-2">
            {sec.fields.map((f) => {
              const err = errors[f.name]
              const common = { id: f.name, name: f.name, className: 'input', 'aria-invalid': !!err, 'aria-describedby': err ? `${f.name}-e` : undefined }
              return (
                <div key={f.name} className={f.type === 'textarea' ? 'md:col-span-2' : ''}>
                  <label htmlFor={f.name} className="label">{f.label}{f.required && ' *'}</label>
                  {f.options ? (
                    <select {...common} value={String(v[f.name] ?? '')} onChange={(e) => set(f.name, e.target.value)}>
                      {!f.required && f.name !== 'fundingType' && f.name !== 'countryMatch' && f.name !== 'applicationCycle' && f.name !== 'verificationStatus' && <option value="">Not stated</option>}
                      {f.required && !v[f.name] && <option value="">Choose…</option>}
                      {f.options.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
                    </select>
                  ) : f.type === 'textarea' ? (
                    <textarea {...common} rows={3} value={String(v[f.name] ?? '')} onChange={(e) => set(f.name, e.target.value)} />
                  ) : (
                    <input {...common} type={f.type ?? 'text'} value={String(v[f.name] ?? '')} onChange={(e) => set(f.name, e.target.value)} />
                  )}
                  {err ? <p id={`${f.name}-e`} role="alert" className="mt-1 text-xs text-danger-600">{err}</p> : f.hint && <p className="mt-1 text-xs text-surface-500">{f.hint}</p>}
                </div>
              )
            })}
          </div>
          {sec.title === 'Application' && (
            <div className="flex flex-wrap gap-4 mt-4 text-sm">
              {(mode === 'admin' ? (['isRemote', 'isInPerson', 'isFeatured'] as const) : (['isRemote', 'isInPerson'] as const)).map((k) => (
                <label key={k} className="flex items-center gap-2">
                  <input type="checkbox" checked={v[k] === true} onChange={(e) => set(k, e.target.checked)} className="rounded border-surface-300" />
                  {{ isRemote: 'Remote', isInPerson: 'In person', isFeatured: 'Feature on home page' }[k]}
                </label>
              ))}
            </div>
          )}
          {errors.isInPerson && sec.title === 'Application' && <p role="alert" className="mt-1 text-xs text-danger-600">{errors.isInPerson}</p>}
        </fieldset>
      ))}

      {mode === 'submit' && (
        <div className="card p-5">
          <label htmlFor="submitterRole" className="label">Your connection to this opportunity (optional)</label>
          <input id="submitterRole" value={submitterRole} onChange={(e) => setSubmitterRole(e.target.value)} maxLength={100} className="input" placeholder="e.g. programme staff, past participant, student" />
          {organizations.length > 0 && (
            <div className="mt-4">
              <label htmlFor="organizationId" className="label">Submit on behalf of</label>
              <select id="organizationId" value={organizationId} onChange={(e) => setOrganizationId(e.target.value)} className="input">
                <option value="">Just me</option>
                {organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
              <p className="mt-1 text-xs text-surface-500">Once approved, the listing shows on your organisation&rsquo;s page.</p>
            </div>
          )}
        </div>
      )}
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-sm ${msg.ok ? 'text-success-700' : 'text-danger-600'}`}>{msg.text}{!msg.ok && Object.keys(errors).length ? ` (${Object.keys(errors).length})` : ''}</p>}
      {errors._ && <p role="alert" className="text-sm text-danger-600">{errors._}</p>}
      <Button type="submit" loading={pending}>{mode === 'submit' ? 'Submit for review' : id ? 'Save changes' : 'Create opportunity'}</Button>
    </form>
  )
}
