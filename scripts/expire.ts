// Marks opportunities past their closing date as EXPIRED and removes ended rate-limit
// windows. Safe to run repeatedly; schedule daily.
import { markExpired } from '../src/lib/db/opportunities'
import { pruneCounters } from '../src/lib/db/rate-limit'
import prisma from '../src/lib/db/client'

;(async () => {
  const ids = await markExpired()
  const pruned = await pruneCounters()
  console.log(`Expired ${ids.length} opportunit${ids.length === 1 ? 'y' : 'ies'}; removed ${pruned} ended rate-limit window(s)`)
})().finally(() => prisma.$disconnect())
