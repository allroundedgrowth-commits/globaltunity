// Globetunity Assistant (spec 08). Answers are grounded in the stored record and the
// engine's result. The model explains; it never decides eligibility.

import type { MatchResult, OpportunityWithCategory, UserProfileData } from '@/types'
import { matchBlock, opportunityBlock, profileBlock, profileSubset } from './context'
import { fallbackAnswer } from './fallback'
import { getProvider, type ChatMessage } from './provider'
import { logger } from '@/lib/logger'

export interface AssistantAnswer {
  /** Text taken from the stored record or the eligibility engine. */
  official: string
  /** Model-written advice. Empty when the fallback answered. */
  suggestions: string
  source: 'ai' | 'fallback'
}

export const SYSTEM_PROMPT = `You are the Globetunity Assistant. You help people anywhere in the world understand one opportunity and their eligibility for it.

Rules:
- Use only the OFFICIAL RECORD and ELIGIBILITY RESULT below. Never invent requirements, amounts, dates, links or contacts.
- Eligibility is decided by the ELIGIBILITY RESULT. Repeat its category; never contradict or upgrade it. If it says something needs confirmation, say so.
- When a fact is "Not stated", say it is not stated and point to the official application link.
- Never promise acceptance.
- Write in plain, short sentences. The reader may not be a native English speaker.

Answer in exactly two sections, with these headings on their own lines:
FROM THE RECORD:
(facts from the record or eligibility result that answer the question)
SUGGESTIONS:
(your practical advice, clearly as advice; may be "None")`

function split(text: string): { official: string; suggestions: string } | null {
  const m = text.match(/FROM THE RECORD:\s*([\s\S]*?)\s*SUGGESTIONS:\s*([\s\S]*)$/i)
  if (!m) return null
  return { official: m[1].trim(), suggestions: m[2].trim().replace(/^none\.?$/i, '') }
}

export async function askAssistant(input: {
  question: string
  history: ChatMessage[]
  opportunity: OpportunityWithCategory
  match: MatchResult | null
  profile: UserProfileData | null
  now: Date
}): Promise<AssistantAnswer> {
  const { question, history, opportunity, match, profile, now } = input
  const provider = getProvider()
  const fallback = (): AssistantAnswer => ({ official: fallbackAnswer(question, opportunity, match), suggestions: '', source: 'fallback' })
  if (!provider) return fallback()

  const context = [
    'OFFICIAL RECORD:', opportunityBlock(opportunity),
    '', 'ELIGIBILITY RESULT:', match ? matchBlock(match) : 'Not available: the user has no profile.',
    '', 'USER PROFILE (partial):', profile ? profileBlock(profileSubset(profile, now)) : 'Not available.',
  ].join('\n')

  try {
    const text = await provider.complete([
      { role: 'system', content: `${SYSTEM_PROMPT}\n\n${context}` },
      ...history.slice(-10),
      { role: 'user', content: question },
    ])
    const parts = split(text)
    // A reply that ignores the required structure cannot be labelled safely.
    return parts ? { ...parts, source: 'ai' } : fallback()
  } catch (err) {
    logger.warn('assistant provider failed, using fallback', { err })
    return fallback()
  }
}
