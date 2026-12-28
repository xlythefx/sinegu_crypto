/**
 * What the Trades tab of one user's admin page works out from its rows
 * (2026-12-28): the coin list, the profit boxes over a narrowed list, and the
 * strategy it hands to Analytics. Pure — no React.
 */
import { coinKey } from './chart'
import type { AdminOpenPosition, AdminPastTrade } from '../types/admin'

/** Coins with their row counts, most rows first. One entry per coin: Binance
 *  "LTCUSDT" and MEXC "LTC_USDT" are the same one. */
export function coinCounts(rows: { symbol: string }[]): [string, number][] {
  const counts = new Map<string, number>()
  for (const { symbol } of rows) {
    const key = coinKey(symbol)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}

export interface UserTradesTotals {
  realized: number
  unrealized: number
  total: number
  /** The trades' own % (each one's share of its day, the API's) added; null = none measured. */
  pct: number | null
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** The profit boxes for exactly the rows listed under them, after fees. */
export function userTradesTotals(
  trades: { realized_pnl: AdminPastTrade['realized_pnl'] | null; pct?: number | null }[],
  positions: Pick<AdminOpenPosition, 'unrealized_pnl'>[],
): UserTradesTotals {
  const realized = trades.reduce((s, t) => s + (t.realized_pnl ?? 0), 0)
  const unrealized = positions.reduce((s, p) => s + p.unrealized_pnl, 0)
  const measured = trades.filter((t) => t.pct != null)
  return {
    realized: round2(realized),
    unrealized: round2(unrealized),
    total: round2(realized + unrealized),
    pct: measured.length > 0 ? round2(measured.reduce((s, t) => s + (t.pct ?? 0), 0)) : null,
  }
}

/**
 * The strategy to carry from Trades (`?strategy=`) to Analytics (`?strats=`)
 * when the first is left for the second, or null. Each pick goes along ONCE:
 * `last` is the one carried before, so clearing it in Analytics sticks. A
 * strategy picked in Analytics itself is never replaced.
 */
export function carriedStrategy(params: URLSearchParams, last: string | null): string | null {
  const picked = params.get('strategy')
  if (!picked || picked === 'all' || picked === last) return null
  const there = params.get('strats')
  return there && there !== last ? null : picked
}
