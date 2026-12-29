/** In-depth per-strategy analytics — pure, no React. Builds on strategyStats.ts
 *  with the richer metrics the strategy DETAIL page needs (streaks, best/worst,
 *  expectancy, per-asset, and seasonality breakdowns).
 *
 *  The admin strategy pages call this with `basis: 'net'` (after fees, since
 *  2026-11-19); the trader's pages pass the "Profit shown" switch's basis
 *  (`useFeeBasis`, after fees by default since 2026-11-30). Every figure
 *  here follows the basis. */

import type { PastPosition } from '../types/dashboard'
import { coinKey } from './chart'
import { strategyKey } from './tradeScope'
import {
  computeStrategyStats,
  isPending,
  tradePnlOn,
  type PnlBasis,
  type StrategyStats,
  type StrategyTrade,
} from './strategyStats'

export interface AssetBreakdown {
  ticker: string
  trades: number
  /** Trades with a result in; 0 = every one is still waiting for its result. */
  settled: number
  wins: number
  losses: number
  winrate: number
  totalPnl: number
  /** null = no losing trades yet ("∞"). */
  profitFactor: number | null
}

export interface DowBucket {
  /** 0 = Sunday … 6 = Saturday (JS getDay). */
  day: number
  pnl: number
  trades: number
  wins: number
  losses: number
}

export interface MonthBucket {
  /** "YYYY-MM" */
  ym: string
  pnl: number
  trades: number
}

export interface StrategyDetail extends StrategyStats {
  bestTrade: number
  worstTrade: number
  maxWinStreak: number
  maxLossStreak: number
  /** Average P&L per trade. */
  expectancy: number
  byAsset: AssetBreakdown[]
  /** 7 buckets, index 0 = Sunday … 6 = Saturday. */
  byDayOfWeek: DowBucket[]
  byMonth: MonthBucket[]
}

/** Parse a MySQL datetime ("2026-06-11 14:30:00") into a Date safely. */
function parseClosedAt(closedAt: string): Date {
  return new Date(closedAt.replace(' ', 'T'))
}

/**
 * Map the user's raw closed positions to StrategyTrade rows, bucketing a
 * null/empty strategy tag as "Untagged", sorted ascending by close date so the
 * cumulative equity curve reads left→right.
 */
export function pastPositionsToStrategyTrades(
  rows: PastPosition[],
): StrategyTrade[] {
  return rows
    .map((r) => ({
      // "Untagged", the filter chips' word for it (it said "Manual").
      strategy: strategyKey(r.strategy),
      symbol: r.symbol,
      // Null stays null: "no result yet" is not a $0 trade.
      realized_pnl: r.realized_pnl,
      exchange_fee: r.exchange_fee,
      closed_at: r.closed_at,
      // The venue the row came from: without it every trade read as Binance
      // (`tradeExchange`), and the strategy page said "· Binance" for MEXC too.
      exchange: r.exchange,
    }))
    .sort((a, b) => a.closed_at.localeCompare(b.closed_at))
}

/**
 * Full detail stats for one strategy. `allTrades` should already be this
 * strategy's trades (ascending). Excluded tickers are dropped from every
 * metric, mirroring computeStrategyStats.
 */
export function computeStrategyDetail(
  key: string,
  allTrades: StrategyTrade[],
  excluded: Set<string>,
  basis: PnlBasis = 'net',
): StrategyDetail {
  const base = computeStrategyStats(key, allTrades, excluded, basis)
  const basisTotal = basis === 'gross' ? base.totalPnlGross : base.totalPnl

  const trades = excluded.size
    ? allTrades.filter((t) => !excluded.has(coinKey(t.symbol)))
    : allTrades

  // Not 0: an all-loss strategy's best trade is its smallest loss, not "+0.00".
  let bestTrade = -Infinity
  let worstTrade = Infinity
  let curWin = 0
  let curLoss = 0
  let maxWinStreak = 0
  let maxLossStreak = 0
  let settled = 0

  interface AssetAcc {
    trades: number
    /** The trades with a result: what the win rate is measured on. */
    settled: number
    wins: number
    losses: number
    grossWin: number
    grossLoss: number
    totalPnl: number
  }
  const assetMap = new Map<string, AssetAcc>()
  const dow: DowBucket[] = Array.from({ length: 7 }, (_, day) => ({
    day,
    pnl: 0,
    trades: 0,
    wins: 0,
    losses: 0,
  }))
  const monthMap = new Map<string, MonthBucket>()

  for (const t of trades) {
    const pnl = tradePnlOn(t, basis)
    // Above zero is a win, below it a loss, exactly zero neither — the same
    // rule as computeStrategyStats and the API.
    const win = pnl > 0
    const loss = pnl < 0
    // Waiting for its result: not the worst trade, and it ends no run.
    const pending = isPending(t)
    if (!pending) {
      settled += 1
      bestTrade = Math.max(bestTrade, pnl)
      worstTrade = Math.min(worstTrade, pnl)
    }

    if (win) {
      curWin += 1
      curLoss = 0
      maxWinStreak = Math.max(maxWinStreak, curWin)
    } else if (loss) {
      curLoss += 1
      curWin = 0
      maxLossStreak = Math.max(maxLossStreak, curLoss)
    } else if (!pending) {
      curWin = 0
      curLoss = 0
    }

    // per-asset: one row per coin, whatever each exchange spells it
    const ticker = coinKey(t.symbol)
    const acc =
      assetMap.get(ticker) ??
      { trades: 0, settled: 0, wins: 0, losses: 0, grossWin: 0, grossLoss: 0, totalPnl: 0 }
    acc.trades += 1
    if (!isPending(t)) acc.settled += 1
    acc.totalPnl += pnl
    if (win) {
      acc.wins += 1
      acc.grossWin += pnl
    } else if (loss) {
      acc.losses += 1
      acc.grossLoss += Math.abs(pnl)
    }
    assetMap.set(ticker, acc)

    // seasonality
    const d = parseClosedAt(t.closed_at)
    if (!Number.isNaN(d.getTime())) {
      const b = dow[d.getDay()]
      b.pnl += pnl
      b.trades += 1
      if (win) b.wins += 1
      else if (loss) b.losses += 1
    }
    const ym = t.closed_at.slice(0, 7)
    const m = monthMap.get(ym) ?? { ym, pnl: 0, trades: 0 }
    m.pnl += pnl
    m.trades += 1
    monthMap.set(ym, m)
  }

  const byAsset: AssetBreakdown[] = Array.from(assetMap.entries())
    .map(([ticker, a]) => ({
      ticker,
      trades: a.trades,
      settled: a.settled,
      wins: a.wins,
      losses: a.losses,
      winrate: a.settled > 0 ? (a.wins / a.settled) * 100 : 0,
      totalPnl: a.totalPnl,
      profitFactor: a.grossLoss > 0 ? a.grossWin / a.grossLoss : null,
    }))
    .sort((x, y) => y.totalPnl - x.totalPnl)

  const byMonth = Array.from(monthMap.values()).sort((a, b) =>
    a.ym.localeCompare(b.ym),
  )

  return {
    ...base,
    bestTrade: bestTrade === -Infinity ? 0 : bestTrade,
    worstTrade: worstTrade === Infinity ? 0 : worstTrade,
    maxWinStreak,
    maxLossStreak,
    expectancy: settled > 0 ? basisTotal / settled : 0,
    byAsset,
    byDayOfWeek: dow,
    byMonth,
  }
}
