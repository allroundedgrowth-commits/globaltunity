// Marks opportunities past their closing date as EXPIRED. Safe to run repeatedly.
// Public queries already hide them by date, so this keeps stored status in step.
import { markExpired } from '../src/lib/db/opportunities'
import prisma from '../src/lib/db/client'

markExpired()
  .then((ids) => console.log(`Expired ${ids.length} opportunit${ids.length === 1 ? 'y' : 'ies'}`))
  .finally(() => prisma.$disconnect())
