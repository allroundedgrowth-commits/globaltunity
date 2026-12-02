// Usage: npm run import -- data/opportunities/curated.json [--dry-run]

import { JsonFileSource } from '../src/lib/ingest/json-file-source'
import { importOpportunities } from '../src/lib/ingest/import'
import prisma from '../src/lib/db/client'

async function main() {
  const args = process.argv.slice(2)
  const dryRun = args.includes('--dry-run')
  const files = args.filter((a) => !a.startsWith('--'))
  if (!files.length) throw new Error('Pass at least one JSON file')

  let failed = false
  for (const file of files) {
    const r = await importOpportunities(new JsonFileSource(file), { dryRun })
    console.log(`\n${r.source}${dryRun ? ' (dry run, nothing written)' : ''}`)
    console.log(`  created ${r.created.length}, updated ${r.updated.length}, unchanged ${r.unchanged.length}, invalid ${r.invalid.length}`)
    for (const i of r.invalid) console.log(`  ✗ #${i.index} ${i.title ?? ''} [${i.path}] ${i.message}`)
    for (const d of r.possibleDuplicates) console.log(`  ⚠ ${d.slug} may duplicate ${d.matches.join(', ')} (${d.reason})`)
    for (const s of r.reverification) console.log(`  ↺ ${s} changed and needs re-verification`)
    if (r.invalid.length) failed = true
  }
  await prisma.$disconnect()
  if (failed) process.exit(1)
}

main().catch(async (e) => {
  console.error(e instanceof Error ? e.message : e)
  await prisma.$disconnect()
  process.exit(1)
})
