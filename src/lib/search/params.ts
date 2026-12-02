// Parses search query parameters. Each field is validated on its own, so one bad
// value is dropped without discarding the rest (spec 04 R5).

import { z } from 'zod'
import { EDUCATION_LEVELS } from '@/lib/profile/schema'
import { FUNDING_TYPES } from '@/lib/ingest/schema'
import { isValidCountryCode } from '@/lib/utils/countries'

const bool = z.enum(['true', '1', 'on']).transform(() => true)
const country = z.string().trim().toUpperCase().refine(isValidCountryCode)

const fields = {
  q: z.string().trim().min(1).max(100),
  category: z.string().trim().regex(/^[a-z0-9-]{1,60}$/),
  country,
  citizenship: country,
  includeUnstated: bool,
  educationLevel: z.enum(EDUCATION_LEVELS),
  field: z.string().trim().min(2).max(60),
  fundingType: z.enum(FUNDING_TYPES),
  fullyFunded: bool,
  closesWithin: z.enum(['7', '30', '90']).transform(Number),
  age: z.coerce.number().int().min(13).max(110),
  experience: z.coerce.number().int().min(0).max(60),
  format: z.enum(['remote', 'in-person']),
  verification: z.enum(['VERIFIED', 'PENDING', 'UNVERIFIED']),
  openNow: bool,
  sort: z.enum(['relevance', 'deadline', 'newest']),
  page: z.coerce.number().int().min(1).max(1000),
} as const

type Fields = typeof fields
export type SearchParams = { [K in keyof Fields]?: z.output<Fields[K]> }
export type RawParams = Record<string, string | string[] | undefined>

export function parseSearchParams(raw: RawParams): SearchParams {
  const out: Record<string, unknown> = {}
  for (const [key, schema] of Object.entries(fields)) {
    const value = Array.isArray(raw[key]) ? raw[key]![0] : raw[key]
    if (value === undefined || value === '') continue
    const r = (schema as z.ZodTypeAny).safeParse(value)
    if (r.success) out[key] = r.data
  }
  return out as SearchParams
}

/** Filters a user has applied, for "active filter" chips and the clear-all link. */
export const FILTER_KEYS = [
  'q', 'category', 'country', 'citizenship', 'educationLevel', 'field', 'fundingType', 'fullyFunded',
  'closesWithin', 'age', 'experience', 'format', 'verification', 'openNow',
] as const satisfies readonly (keyof SearchParams)[]
