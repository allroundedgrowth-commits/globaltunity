'use client'

import { useEffect } from 'react'
import { recordViewAction } from '@/lib/opportunities/actions'

/** Fires once after the detail page renders for a signed-in user. */
export function ViewRecorder({ opportunityId }: { opportunityId: string }) {
  useEffect(() => { void recordViewAction(opportunityId) }, [opportunityId])
  return null
}
