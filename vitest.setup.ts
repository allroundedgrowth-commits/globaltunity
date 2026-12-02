import fc from 'fast-check'

// 200 runs per property by default; raise with FC_NUM_RUNS for deeper checks.
fc.configureGlobal({ numRuns: Number(process.env.FC_NUM_RUNS ?? 200) })

// Minimal valid environment for code that reads env(). Integration tests set DATABASE_URL themselves.
process.env.AUTH_SECRET ??= 'test-secret-'.padEnd(40, 'x')
process.env.DATABASE_URL ??= 'file:./dev.db'
