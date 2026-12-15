import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { parseCoins, serializeCoins, toggleCoin } from '../lib/dashboardCoins'

/**
 * The dashboard's coin filter, read from and written to `?coins=` (replace,
 * so flipping coins never piles up Back steps). Every other query parameter
 * is kept.
 */
export function useDashboardCoins() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('coins')
  const coins = useMemo(() => parseCoins(raw), [raw])

  const setCoins = useCallback(
    (next: string[]) => {
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev)
          const value = serializeCoins(next)
          if (value === null) p.delete('coins')
          else p.set('coins', value)
          return p
        },
        { replace: true },
      )
    },
    [setParams],
  )

  const toggle = useCallback((key: string) => setCoins(toggleCoin(coins, key)), [coins, setCoins])
  const clear = useCallback(() => setCoins([]), [setCoins])

  return { coins, setCoins, toggle, clear }
}
