// Run by scripts/vercel-build.sh before anything else. Fails the deploy with the names of the
// misconfigured variables (never their values), instead of the live site failing later.
import { parseEnv } from '../src/lib/env'

/** Names only: shows where a build is running and which near-miss variable names it can see. */
function explainMissing(missing: string[]) {
  const e = process.env
  console.error('')
  console.error('This build is running in:')
  console.error(`  Vercel environment: ${e.VERCEL_ENV ?? 'not on Vercel'}  (variables must be enabled for this one)`)
  if (e.VERCEL_PROJECT_PRODUCTION_URL) console.error(`  Vercel project domain: ${e.VERCEL_PROJECT_PRODUCTION_URL}  (add variables to the project with this domain)`)
  if (e.VERCEL_GIT_COMMIT_REF) console.error(`  Git branch: ${e.VERCEL_GIT_COMMIT_REF}`)
  const names = Object.keys(e)
  for (const want of missing) {
    const core = want.replace(/^AUTH_|^NEXT_PUBLIC_/, '').toLowerCase()
    const near = names.filter((n) => n !== want && (n.trim().toUpperCase() === want || n.toLowerCase().includes(core)))
    console.error(`  ${want}: not present.${near.length ? ` Similar names found: ${near.map((n) => JSON.stringify(n)).join(', ')}. Rename to exactly ${want}.` : ' No similar names found either.'}`)
  }
}

try {
  parseEnv({ ...process.env, NODE_ENV: 'production' })
  console.log('Environment variables: ok')
} catch (e) {
  const message = String((e as Error).message)
  console.error(message)
  const missing = [...message.matchAll(/- (\w+): Invalid input: expected string, received undefined/g)].map((m) => m[1])
  if (missing.length) explainMissing(missing)
  console.error('Fix these in Vercel -> Settings -> Environment Variables (Production), then redeploy.')
  process.exit(1)
}
