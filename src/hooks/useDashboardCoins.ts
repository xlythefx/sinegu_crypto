import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { parseCoins, serializeCoins, toggleCoin } from '../lib/dashboardCoins'

/** The last pick, per browser TAB (sessionStorage), so it follows the trader
 *  from the Dashboard to Positions and back. */
const STORAGE_KEY = 'pixel-alpha.coins'

function readSaved(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

function save(value: string | null) {
  try {
    if (value === null) sessionStorage.removeItem(STORAGE_KEY)
    else sessionStorage.setItem(STORAGE_KEY, value)
  } catch {
    /* storage unavailable — the URL alone carries it */
  }
}

/**
 * The coin filter shared by the Trading Dashboard and Positions, read from and
 * written to `?coins=` (replace, so flipping coins never piles up Back steps).
 * Every other query parameter is kept.
 *
 * The URL is the truth: a shared link shows its coins. A page opened WITHOUT
 * `?coins=` picks up the tab's last pick (the sidebar links carry no query) and
 * writes it into its own URL at once, so what is on screen and the address
 * always agree. "Every coin" clears both.
 */
export function useDashboardCoins() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('coins')
  // Read once, on the first render, so the first request already carries the
  // restored pick (no every-coin fetch thrown away a moment later).
  const restored = useRef<string | null | undefined>(undefined)
  if (restored.current === undefined) restored.current = raw === null ? readSaved() : null
  const source = raw ?? restored.current
  const coins = useMemo(() => parseCoins(source), [source])

  const write = useCallback(
    (value: string | null) => {
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev)
          if (value === null) p.delete('coins')
          else p.set('coins', value)
          return p
        },
        { replace: true },
      )
    },
    [setParams],
  )

  // A restored pick goes into the address; a pick from a link is remembered.
  useEffect(() => {
    if (raw === null && restored.current) write(restored.current)
    else if (raw !== null) save(serializeCoins(parseCoins(raw)))
  }, [raw, write])

  const setCoins = useCallback(
    (next: string[]) => {
      const value = serializeCoins(next)
      restored.current = null
      save(value)
      write(value)
    },
    [write],
  )

  const toggle = useCallback((key: string) => setCoins(toggleCoin(coins, key)), [coins, setCoins])
  const clear = useCallback(() => setCoins([]), [setCoins])

  return { coins, setCoins, toggle, clear }
}
