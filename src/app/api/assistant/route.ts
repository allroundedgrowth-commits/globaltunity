import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { getOpportunityById } from '@/lib/db/opportunities'
import { getProfile } from '@/lib/db/profile'
import { calculateMatch } from '@/lib/matching/engine'
import { askAssistant } from '@/lib/ai/assistant'
import { rateLimit } from '@/lib/rate-limit'

const bodySchema = z.object({
  question: z.string().trim().min(1).max(500),
  opportunityId: z.string().min(1).max(40),
  history: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(2000) }))
    .max(10)
    .default([]),
})

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in to use the assistant' }, { status: 401 })

  if (!(await rateLimit(`assistant:${session.user.id}`, 20, 60 * 60 * 1000)).ok) {
    return NextResponse.json({ error: 'You have reached the hourly question limit. Try again later.' }, { status: 429 })
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid question' }, { status: 400 })

  // The record always comes from the database, never from the client.
  const opportunity = await getOpportunityById(parsed.data.opportunityId)
  if (!opportunity || opportunity.status === 'DRAFT' || opportunity.status === 'ARCHIVED') {
    return NextResponse.json({ error: 'Opportunity not found' }, { status: 404 })
  }

  const now = new Date()
  const profile = await getProfile(session.user.id)
  const match = profile ? calculateMatch(opportunity, profile, now) : null
  const answer = await askAssistant({ question: parsed.data.question, history: parsed.data.history, opportunity, match, profile, now })
  return NextResponse.json(answer)
}
