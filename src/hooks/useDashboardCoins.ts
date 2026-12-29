import { useCallback, useEffect, useMemo } from 'react'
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
  // No `?coins=` in the address: use the tab's saved pick — on EVERY render,
  // not only the first. Read once, the sidebar's "Dashboard" link (which
  // carries no query) left the page on every coin while the saved pick stayed
  // behind, to come back on Positions and on the next visit (2026-12-19).
  // Reading it during render also means the first request already carries it.
  const source = raw ?? readSaved()
  const coins = useMemo(() => parseCoins(source), [source])

  const write = useCallback(
    (value: string | null, alsoDrop: readonly string[] = []) => {
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev)
          if (value === null) p.delete('coins')
          else p.set('coins', value)
          for (const key of alsoDrop) p.delete(key)
          return p
        },
        { replace: true },
      )
    },
    [setParams],
  )

  // A restored pick goes into the address; a pick from a link is remembered.
  useEffect(() => {
    if (raw !== null) {
      save(serializeCoins(parseCoins(raw)))
      return
    }
    const saved = readSaved()
    if (saved) write(saved)
  }, [raw, write])

  const setCoins = useCallback(
    (next: string[]) => {
      const value = serializeCoins(next)
      save(value)
      write(value)
    },
    [write],
  )

  const toggle = useCallback((key: string) => setCoins(toggleCoin(coins, key)), [coins, setCoins])
  const clear = useCallback(() => setCoins([]), [setCoins])
  /** Every coin AND these other query keys, in ONE write: two writes in a row
   *  would each start from the old address and undo the other. */
  const clearWith = useCallback(
    (keys: readonly string[]) => {
      save(null)
      write(null, keys)
    },
    [write],
  )

  return { coins, setCoins, toggle, clear, clearWith }
}
