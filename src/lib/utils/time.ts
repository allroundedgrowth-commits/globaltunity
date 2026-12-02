// Time-zone helpers using only Intl, so they work on server and client.

/** Offset in minutes of `timeZone` from UTC at the instant `at` (e.g. +60 for Europe/Berlin in winter). */
export function offsetMinutes(timeZone: string, at: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(at)
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value)
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'))
  return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60000)
}

/**
 * Converts a wall-clock time in `timeZone` ("2026-12-08T23:59") to a UTC instant.
 * Repeated times (autumn fall-back) resolve to the first occurrence. Skipped times
 * (spring-forward gap) move forward by the gap, e.g. 02:30 -> 03:30, the same rule
 * as Temporal's "compatible" disambiguation.
 */
export function zonedToUtc(local: string, timeZone: string): Date {
  const m = local.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/)
  if (!m) throw new Error(`Expected YYYY-MM-DDTHH:mm, got "${local}"`)
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])
  const before = offsetMinutes(timeZone, new Date(wall - 12 * 3600_000))
  const after = offsetMinutes(timeZone, new Date(wall + 12 * 3600_000))
  for (const off of [before, after]) {
    const c = new Date(wall - off * 60000)
    if (utcToZoned(c, timeZone) === local) return c
  }
  return new Date(wall - before * 60000)
}

/** The inverse: UTC instant -> "YYYY-MM-DDTHH:mm" wall time in `timeZone` (for form inputs). */
export function utcToZoned(at: Date, timeZone: string): string {
  const local = new Date(at.getTime() + offsetMinutes(timeZone, at) * 60000)
  return local.toISOString().slice(0, 16)
}
