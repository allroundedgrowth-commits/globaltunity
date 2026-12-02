import fc from 'fast-check'

// 200 runs per property by default; raise with FC_NUM_RUNS for deeper checks.
fc.configureGlobal({ numRuns: Number(process.env.FC_NUM_RUNS ?? 200) })
