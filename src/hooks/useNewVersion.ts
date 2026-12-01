import { useCallback, useEffect, useState } from 'react'
import { entryScriptOf, isNewerBuild } from '../lib/appVersion'

/** How often an open tab asks whether a new build is out. */
const CHECK_MS = 5 * 60_000
/** "Later" hides the prompt this long, then it asks again. */
const SNOOZE_MS = 15 * 60_000

/** The entry bundle this tab is running (null in a dev build). */
function runningBuild(): string | null {
  const script = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/index-"]')
  const src = script?.getAttribute('src') ?? null
  return src && entryScriptOf(`src="${src}"`)
}

/**
 * Watches for a new build of the site while a tab stays open: every 5
 * minutes, and whenever the tab comes back into view, it reads the live
 * `index.html` (no-cache on nginx; a query string keeps any CDN copy out)
 * and compares its entry bundle with the one this tab loaded
 * (`lib/appVersion`). Production builds only. Once a new build is seen it
 * stops asking; `show` is true until the person reloads, and `later()` hides
 * it for 15 minutes at a time.
 */
export function useNewVersion(): { show: boolean; later: () => void } {
  const [available, setAvailable] = useState(false)
  const [snoozedUntil, setSnoozedUntil] = useState(0)
  const [, setTick] = useState(0)

  useEffect(() => {
    if (!import.meta.env.PROD || available) return
    const running = runningBuild()
    if (!running) return

    let stopped = false
    const check = async () => {
      if (stopped || document.visibilityState !== 'visible') return
      try {
        const res = await fetch(`/index.html?v=${Date.now()}`, { cache: 'no-store', credentials: 'omit' })
        if (!res.ok) return
        if (isNewerBuild(running, entryScriptOf(await res.text()))) setAvailable(true)
      } catch {
        // Offline or mid-deploy: ask again at the next tick.
      }
    }
    const timer = window.setInterval(check, CHECK_MS)
    const onVisible = () => void check()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => {
      stopped = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [available])

  // Wake up when a snooze runs out, so the prompt comes back by itself.
  useEffect(() => {
    if (snoozedUntil === 0) return
    const id = window.setTimeout(() => setTick((t) => t + 1), Math.max(0, snoozedUntil - Date.now()) + 50)
    return () => window.clearTimeout(id)
  }, [snoozedUntil])

  const later = useCallback(() => setSnoozedUntil(Date.now() + SNOOZE_MS), [])

  return { show: available && Date.now() >= snoozedUntil, later }
}
