'use client'

import { useEffect, useState } from 'react'
import { useViewerPrefs } from '@/components/ViewerPrefs'

const DAY = 24 * 60 * 60 * 1000

function format(date: Date, timeZone: string | undefined, withTime: boolean, locale?: string) {
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric', month: 'short', year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' } : {}),
    timeZone,
  }).format(date)
}

/**
 * Renders a stored UTC instant in the viewer's time zone, with the zone named.
 * Pass `timeZone` to force a zone, e.g. the user's profile zone or the provider's.
 *
 * The first render must be identical on server and client, so it uses a fixed locale
 * and zone. After mount the browser's locale and zone take over. (If the first render
 * used the browser locale, React would keep the server's text on mismatch and the
 * effect below would never re-render. The e2e time-zone test caught this.)
 */
const FIRST_RENDER_LOCALE = 'en-GB'

export function LocalDateTime({ iso, timeZone: tzProp, withTime = true, relative = false }: { iso: string; timeZone?: string; withTime?: boolean; relative?: boolean }) {
  const prefs = useViewerPrefs()
  // An explicit zone (e.g. the provider's) wins; otherwise the user's profile zone, then the browser's.
  const timeZone = tzProp ?? prefs.timeZone
  const locale = prefs.locale
  const date = new Date(iso)
  const [text, setText] = useState(() => format(date, timeZone ?? 'UTC', withTime, FIRST_RENDER_LOCALE))
  const [rel, setRel] = useState<string | null>(null)

  useEffect(() => {
    setText(format(date, timeZone, withTime, locale))
    if (relative) {
      const days = Math.ceil((date.getTime() - Date.now()) / DAY)
      setRel(days < 0 ? 'closed' : days === 0 ? 'closes today' : days === 1 ? 'closes tomorrow' : `in ${days} days`)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iso, timeZone, locale, withTime, relative])

  return (
    <time dateTime={iso} suppressHydrationWarning>
      {text}
      {rel && <span className="text-surface-500"> ({rel})</span>}
    </time>
  )
}
