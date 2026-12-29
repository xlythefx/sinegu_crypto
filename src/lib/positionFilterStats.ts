import { maxDrawdownOfPcts } from './periodReturn'
import type { DashboardMetrics } from '../types/dashboard'
import type { ActivePosition, ClosedTrade } from '../components/positions/types'

/**
 * The Positions page's stat tiles. The page is AFTER exchange fees throughout
 * (its totals must add up to the after-fee rows listed under them), so every
 * tile is too.
 *
 * Until 2026-12-19 the ratios were BEFORE fees while the wins / losses and
 * the rows beside them were after: ten closes, six up on price, two of those
 * negative once the fee was taken, read "Winrate 60.0%" above "4W / 6L".
 *
 * Two sources, one basis:
 * - the whole account: `/dashboard/summary`'s metrics, read on their
 *   after-fee twins ({@link afterFeeMetrics});
 * - a FILTERED view (exchange / coin / strategy): recomputed here from the
 *   rows the tables list, so the tiles describe those rows
 *   ({@link filteredPositionStats}), by the API's own rules
 *   (UserStatsService::tradeRatios on `pnl_net`).
 */
export interface FilteredStats {
  realized: number
  unrealized: number
  total: number
  metrics: DashboardMetrics
}

const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * The summary's metrics with each ratio on its after-fee twin, under the
 * plain keys the tiles read. A twin an older API does not send falls back to
 * the plain figure.
 */
export function afterFeeMetrics(m: DashboardMetrics): DashboardMetrics {
  return {
    ...m,
    win_rate: m.win_rate_net !== undefined ? m.win_rate_net : m.win_rate,
    profit_factor: m.profit_factor_net !== undefined ? m.profit_factor_net : m.profit_factor,
    expectancy: m.expectancy_net !== undefined ? m.expectancy_net : m.expectancy,
    avg_rr: m.avg_rr_net !== undefined ? m.avg_rr_net : m.avg_rr,
    max_drawdown: m.max_drawdown_net !== undefined ? m.max_drawdown_net : m.max_drawdown,
    sharpe: m.sharpe_net !== undefined ? m.sharpe_net : m.sharpe,
  }
}

export function filteredPositionStats(
  closed: ClosedTrade[],
  open: ActivePosition[],
): FilteredStats {
  const gross = (t: ClosedTrade) => t.pnl + (t.fee ?? 0)
  const realized = closed.reduce((s, t) => s + t.pnl, 0)
  const realizedGross = closed.reduce((s, t) => s + gross(t), 0)
  const unrealized = open.reduce((s, p) => s + p.unrealizedPnl, 0)
  const fees = closed.reduce((s, t) => s + (t.fee ?? 0), 0)

  // After fees: a trade that won on price and lost to its fee is a loss here,
  // exactly as its row says.
  const wins = closed.filter((t) => t.pnl > 0)
  const losses = closed.filter((t) => t.pnl < 0)
  const won = wins.reduce((s, t) => s + t.pnl, 0)
  const lost = Math.abs(losses.reduce((s, t) => s + t.pnl, 0))
  // A close whose result is not in yet is a trade, but no result: counted in a
  // ratio, it pulled the win rate down until the figure arrived (the API's rule).
  const n = closed.filter((t) => !t.pending).length

  return {
    realized: round2(realized),
    unrealized: round2(unrealized),
    total: round2(realized + unrealized),
    metrics: {
      net_pnl: round2(realized + unrealized),
      gross_pnl: round2(realizedGross + unrealized),
      fees: round2(fees),
      win_rate: n ? Math.round((wins.length / n) * 1000) / 10 : null,
      profit_factor: lost > 0 ? round2(won / lost) : null,
      expectancy: n ? round2(realized / n) : null,
      avg_rr:
        wins.length && losses.length && lost > 0
          ? Math.round((won / wins.length / (lost / losses.length)) * 10) / 10
          : null,
      // The deepest fall of the listed trades' % added, after fees, oldest
      // first — the API's ReturnCalculator::maxDrawdown on the same rows.
      max_drawdown: -maxDrawdownOfPcts(chronological(closed).map((t) => t.pnlPct)) || 0,
      sharpe: null,
      trades: closed.length,
    },
  }
}

/** Oldest close first: the API lists closes newest first, so reversed and
 *  then (stably) sorted by UTC day. */
function chronological(trades: ClosedTrade[]): ClosedTrade[] {
  return [...trades].reverse().sort((a, b) => (a.closedDay ?? '').localeCompare(b.closedDay ?? ''))
}
