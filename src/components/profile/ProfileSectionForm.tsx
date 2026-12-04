'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { saveStepAction, skipStepAction } from '@/lib/profile/actions'
import { EDUCATION_LEVEL_LABELS } from '@/types'
import { Check, CountryMultiSelect, CountrySelect, SelectField, TextField } from './fields'

export type FormValues = Record<string, string | boolean | string[]>

interface Props {
  step: number
  initial: FormValues
  categories: { slug: string; name: string }[]
  /** 'onboarding' moves to the next step; 'edit' stays and shows a saved notice. */
  mode: 'onboarding' | 'edit'
  required: boolean
  lastStep: number
}

const EMPLOYMENT = [
  ['STUDENT', 'Student'], ['EMPLOYED_FULL_TIME', 'Employed full time'], ['EMPLOYED_PART_TIME', 'Employed part time'],
  ['SELF_EMPLOYED', 'Self-employed'], ['FREELANCE', 'Freelance'], ['RESEARCHER', 'Researcher'],
  ['UNEMPLOYED', 'Not currently working'], ['OTHER', 'Other'],
].map(([value, label]) => ({ value, label }))

export function ProfileSectionForm({ step, initial, categories, mode, required, lastStep }: Props) {
  const router = useRouter()
  const [v, setV] = useState<FormValues>(initial)
  const [error, setError] = useState<{ message: string; field?: string } | null>(null)
  const [saved, setSaved] = useState(false)
  const [pending, start] = useTransition()

  const str = (k: string) => (v[k] as string) ?? ''
  const bool = (k: string) => (v[k] as boolean) ?? false
  const arr = (k: string) => (v[k] as string[]) ?? []
  const set = (k: string) => (val: string | boolean | string[]) => setV((p) => ({ ...p, [k]: val }))
  const err = (k: string) => (error?.field === k ? error.message : undefined)

  // Offer the browser's time zone as the default when none is stored.
  useEffect(() => {
    if (step === 1 && !str('timeZone')) set('timeZone')(Intl.DateTimeFormat().resolvedOptions().timeZone)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function go(next: number) {
    if (mode === 'edit') {
      // Opportunity scores are computed from the current profile on each render.
      // Refreshing here makes every visible recommendation recalculate immediately.
      router.refresh()
      return
    }
    router.push(next > lastStep ? '/dashboard' : `/onboarding/${next}`)
    router.refresh()
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSaved(false)
    start(async () => {
      const res = await saveStepAction(step, v)
      if (!res.ok) return setError({ message: res.error, field: res.field })
      setSaved(true)
      go(res.next)
    })
  }

  function skip() {
    start(async () => {
      const res = await skipStepAction(step)
      if (!res.ok) return setError({ message: res.error })
      go(res.next)
    })
  }

  const timeZones: string[] = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {step === 1 && (
        <>
          <CountrySelect name="countryOfResidence" label="Country you live in" value={str('countryOfResidence')} onChange={set('countryOfResidence')} error={err('countryOfResidence')} hint="Most opportunities depend on this." />
          <CountrySelect name="countryOfCitizenship" label="Country of citizenship (optional)" value={str('countryOfCitizenship')} onChange={set('countryOfCitizenship')} optional error={err('countryOfCitizenship')} hint="Some opportunities require a specific citizenship." />
          <TextField name="dateOfBirth" type="date" label="Date of birth (optional)" value={str('dateOfBirth')} onChange={set('dateOfBirth')} error={err('dateOfBirth')} hint="Used only to check age limits. Never shown to others." />
          <SelectField name="locale" label="Date and number format" value={str('locale')} onChange={set('locale')} placeholder="Use my browser setting"
            options={[['en-GB', 'English (UK): 8 Dec 2026'], ['en-US', 'English (US): Dec 8, 2026'], ['en-IN', 'English (India)'], ['fr-FR', 'Français'], ['es-ES', 'Español'], ['pt-BR', 'Português (Brasil)'], ['ar-EG', 'العربية'], ['hi-IN', 'हिन्दी'], ['zh-CN', '中文'], ['sw-KE', 'Kiswahili']].map(([value, label]) => ({ value, label }))}
            hint="Page text is in English for now; this changes how dates and numbers look." />
          <SelectField name="timeZone" label="Time zone" value={str('timeZone')} onChange={set('timeZone')} options={timeZones.map((z) => ({ value: z, label: z }))} error={err('timeZone')} hint="Deadlines are shown in this time zone." />
        </>
      )}

      {step === 2 && (
        <>
          <SelectField name="educationLevel" label="Current education level" value={str('educationLevel')} onChange={set('educationLevel')} options={Object.entries(EDUCATION_LEVEL_LABELS).map(([value, label]) => ({ value, label }))} error={err('educationLevel')} />
          <TextField name="institution" label="Institution" value={str('institution')} onChange={set('institution')} error={err('institution')} />
          <TextField name="degree" label="Degree or programme" value={str('degree')} onChange={set('degree')} error={err('degree')} />
          <TextField name="fieldOfStudy" label="Field of study" value={str('fieldOfStudy')} onChange={set('fieldOfStudy')} error={err('fieldOfStudy')} />
          <TextField name="graduationYear" type="number" label="Graduation year" value={str('graduationYear')} onChange={set('graduationYear')} error={err('graduationYear')} />
          <div className="grid grid-cols-2 gap-3">
            <TextField name="gpa" type="number" label="Grade / GPA (optional)" value={str('gpa')} onChange={set('gpa')} error={err('gpa')} />
            <SelectField name="gpaScale" label="Out of" value={str('gpaScale')} onChange={set('gpaScale')} options={['4', '5', '7', '10', '20', '100'].map((n) => ({ value: n, label: n }))} error={err('gpaScale')} />
          </div>
          <TextField name="researchInterests" label="Research interests" value={str('researchInterests')} onChange={set('researchInterests')} hint="Separate with commas." />
        </>
      )}

      {step === 3 && (
        <>
          <SelectField name="employmentStatus" label="Employment status" value={str('employmentStatus')} onChange={set('employmentStatus')} options={EMPLOYMENT} error={err('employmentStatus')} />
          <TextField name="yearsOfExperience" type="number" label="Years of professional experience" value={str('yearsOfExperience')} onChange={set('yearsOfExperience')} error={err('yearsOfExperience')} />
          <TextField name="skills" label="Skills" value={str('skills')} onChange={set('skills')} hint="Separate with commas, e.g. python, data analysis, teaching." />
          <TextField name="careerInterests" label="Career interests" value={str('careerInterests')} onChange={set('careerInterests')} hint="Separate with commas." />
          <TextField name="previousAchievements" label="Previous achievements (optional)" value={str('previousAchievements')} onChange={set('previousAchievements')} error={err('previousAchievements')} />
        </>
      )}

      {step === 4 && (
        <>
          <Check label="I am a founder or co-founder" checked={bool('isFounder')} onChange={set('isFounder')} />
          <TextField name="startupStage" label="Stage (idea, prototype, launched, revenue…)" value={str('startupStage')} onChange={set('startupStage')} error={err('startupStage')} />
          <TextField name="businessSector" label="Business sector" value={str('businessSector')} onChange={set('businessSector')} error={err('businessSector')} />
          <TextField name="projectInterests" label="Project interests" value={str('projectInterests')} onChange={set('projectInterests')} hint="Separate with commas." />
        </>
      )}

      {step === 5 && (
        <>
          <fieldset>
            <legend className="label">Opportunity types you want</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {categories.map((c) => (
                <Check key={c.slug} label={c.name} checked={arr('preferredCategories').includes(c.slug)}
                  onChange={(on) => set('preferredCategories')(on ? [...arr('preferredCategories'), c.slug] : arr('preferredCategories').filter((s) => s !== c.slug))} />
              ))}
            </div>
          </fieldset>
          <CountryMultiSelect name="preferredCountries" label="Countries you would like to go to (optional)" value={arr('preferredCountries')} onChange={set('preferredCountries')} hint="Hold Ctrl or Cmd to pick several." />
          <fieldset className="space-y-2">
            <legend className="label">Funding</legend>
            <Check label="Fully funded only" checked={bool('wantFullyFunded')} onChange={set('wantFullyFunded')} />
            <Check label="Partial funding is fine" checked={bool('wantPartialFunding')} onChange={set('wantPartialFunding')} />
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="label">Format and location</legend>
            <Check label="Remote" checked={bool('wantRemote')} onChange={set('wantRemote')} />
            <Check label="In person" checked={bool('wantInPerson')} onChange={set('wantInPerson')} />
            <Check label="In my own country" checked={bool('wantLocal')} onChange={set('wantLocal')} />
            <Check label="International" checked={bool('wantInternational')} onChange={set('wantInternational')} />
          </fieldset>
        </>
      )}

      {error && !error.field && <p role="alert" className="text-sm text-danger-600">{error.message}</p>}
      {saved && mode === 'edit' && <p role="status" className="text-sm text-success-700">Saved.</p>}

      <div className="flex items-center gap-3 pt-2">
        <Button type="submit" loading={pending}>{mode === 'onboarding' ? (step === lastStep ? 'Finish' : 'Save and continue') : 'Save changes'}</Button>
        {mode === 'onboarding' && !required && (
          <Button type="button" variant="ghost" onClick={skip} disabled={pending}>Skip for now</Button>
        )}
      </div>
    </form>
  )
}
