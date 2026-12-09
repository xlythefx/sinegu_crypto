import { useEffect, useRef, useState } from 'react'

/**
 * The element's content width in CSS pixels, kept current with a
 * ResizeObserver. A chart drawn at its real width keeps its text at the size
 * DESIGN.md sets on every screen; a fixed viewBox scaled to fit shrank the
 * day-of-week labels to ~5px on a phone.
 *
 * `fallback` is the width used before the first measurement (and where
 * ResizeObserver does not exist), so the first paint is a sensible chart.
 */
export function useElementWidth<T extends HTMLElement = HTMLDivElement>(fallback = 600) {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(fallback)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const w = Math.round(el.getBoundingClientRect().width)
      if (w > 0) setWidth(w)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return [ref, width] as const
}
