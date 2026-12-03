// Run by scripts/vercel-build.sh after `prisma generate`. Connects with the direct URL used for
// migrations and explains failures in plain words. Never prints a connection string or password.
import { PrismaClient } from '@prisma/client'

const NAMES = ['DATABASE_URL', 'DATABASE_URL_UNPOOLED', 'POSTGRES_URL', 'POSTGRES_URL_NON_POOLING', 'POSTGRES_PRISMA_URL']
console.log('Database variables set:', NAMES.map((n) => `${n}=${process.env[n] ? 'yes' : 'no'}`).join(', '))

function describe(url: string | undefined) {
  if (!url) return 'not set'
  try {
    const u = new URL(url)
    return `${u.protocol}//${u.hostname}${u.port ? ':' + u.port : ''}${u.pathname} (password ${u.password ? 'present' : 'missing'}, sslmode=${u.searchParams.get('sslmode') ?? 'not set'})`
  } catch {
    return 'not a valid URL (check for quotes, spaces or a missing "postgresql://")'
  }
}

const HELP: Record<string, string> = {
  P1000: 'The database rejected the username or password. Reconnect the Neon database in Vercel -> Storage, or copy a fresh connection string from Neon.',
  P1001: 'The database server could not be reached. Check the host name, that the Neon project is not deleted or suspended, and that the URL ends with ?sslmode=require.',
  P1002: 'The database server was reached but timed out. Neon may be waking up; redeploy once. If it repeats, check the Neon project status.',
  P1003: 'The database name in the URL does not exist on that server.',
  P1010: 'The user has no access to this database.',
  P1011: 'TLS/SSL failed. Add ?sslmode=require to the URL.',
  P1013: 'The connection string is malformed. Copy it again from Neon without quotes or spaces.',
  P1017: 'The server closed the connection. If you use a pooled URL for migrations, set DATABASE_URL_UNPOOLED to the direct (non-pooler) URL.',
}

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED
  console.log('Direct connection used for migrations:', describe(url))
  const db = new PrismaClient({ datasourceUrl: url })
  try {
    await db.$queryRaw`SELECT 1`
    console.log('Database connection: ok')
  } catch (e) {
    const text = String((e as Error).message)
    const byText: [RegExp, string][] = [[/Can't reach database server/i, 'P1001'], [/Authentication failed/i, 'P1000'], [/timed out/i, 'P1002'], [/does not exist/i, 'P1003'], [/must start with the protocol|Validation Error/i, 'P1013'], [/Server has closed the connection/i, 'P1017']]
    const code = (e as { errorCode?: string }).errorCode ?? /\b(P\d{4})\b/.exec(text)?.[1] ?? byText.find(([r]) => r.test(text))?.[1]
    console.error(`Database connection FAILED${code ? ` (${code})` : ''}.`)
    console.error(code && HELP[code] ? HELP[code] : 'See the Prisma message below.')
    console.error(String((e as Error).message).replace(/postgres(ql)?:\/\/[^\s'"]+/g, '<connection string hidden>').split('\n').filter(Boolean).slice(-3).join('\n'))
    process.exit(1)
  } finally {
    await db.$disconnect()
  }
}

void main()
