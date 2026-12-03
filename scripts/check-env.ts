// Run by scripts/vercel-build.sh before anything else. Fails the deploy with the names of the
// misconfigured variables (never their values), instead of the live site failing later.
import { parseEnv } from '../src/lib/env'

try {
  parseEnv({ ...process.env, NODE_ENV: 'production' })
  console.log('Environment variables: ok')
} catch (e) {
  console.error(String((e as Error).message))
  console.error('Fix these in Vercel -> Settings -> Environment Variables (Production), then redeploy.')
  process.exit(1)
}
