/** Pure strategy-statistics helpers — no React. Mirrors the mother
 *  dashboard's AdminStrategies math over closed trades.
 *
 *  BASIS: the ADMIN strategy pages are AFTER exchange fees — `realized_pnl` as
 *  stored, what actually landed on the account (the user's rule, 2026-11-19:
 *  "only purely admin to do after fees"). Until then they led before fees, and
 *  a SANTOS week of +$0.30 wins read "all green" while the same trades were
 *  red in Binance. The CUSTOMER's strategy pages follow the "Profit shown"
 *  switch (`useFeeBasis`): after fees by default since 2026-11-30, before
 *  fees when the customer flips it.
 *
 *  The basis decides every ratio and aggregate (wins/losses, win rate, profit
 *  factor, drawdown, Sharpe, averages, best/worst, per-asset, day/month).
 *  The totals always carry BOTH twins under honest names — `totalPnl` /
 *  `cumulative` / `pnl` after fees, `totalPnlGross` / `cumulativeGross` /
 *  `pnlGross` before — so each page leads with its basis and hovers the other.
 *  A trade with no fee on record (closed before the fee ledger existed)
 *  counts the same on both bases. */

import { coinKey, displaySymbol, seriesColor } from './chart'
import { parseUtc } from './format'

export interface StrategyTrade {
  strategy: string
  symbol: string
  /** As stored: net of exchange fees from the cutoff on, gross before. Null =
   *  the exchange has not reported this close's result yet ({@link isPending}). */
  realized_pnl: number | string | null
  /** The fee already taken out of `realized_pnl`; null/absent when none is recorded. */
  exchange_fee?: number | string | null
  closed_at: string
  /** Which venue's table the row came from (every exchange since 2026-09-27). */
  exchange?: string
  /** LONG / SHORT (the API derives it; absent from an older API). */
  side?: 'LONG' | 'SHORT' | null
  uni_id?: string
  /** Owner's name (`user_credentials.name`) — admin payload only. */
  owner_name?: string | null
  /** Owner's role (`user_credentials.type`: master | user | tester …) — admin payload only. */
  owner_role?: string | null
  /** Stacked entries this close covered (`increments_closed`, 1 when unrecorded). */
  increments?: number
  /** Closed quantity in coins, unsigned — admin payload only (2026-12-07). */
  position_amt?: number | string | null
}

/** True when the trade was the MASTER account's — the strategy's own result. */
export function isMasterTrade(t: StrategyTrade): boolean {
  return t.owner_role === 'master'
}

/** A close whose result is not in yet: a trade, but neither a win nor a loss,
 *  and left out of every ratio (UserStatsService::tradeRatios does the same). */
export function isPending(t: StrategyTrade): boolean {
  return t.realized_pnl === null
}

/** 'net' = after exchange fees (what landed), 'gross' = before them. */
export type PnlBasis = 'net' | 'gross'

/** The trade's P&L after fees — what landed. */
export function tradePnl(t: StrategyTrade): number {
  return Number(t.realized_pnl) || 0
}

/** The trade's P&L before fees — what the strategy made on price. */
export function tradePnlGross(t: StrategyTrade): number {
  return tradePnl(t) + tradeFee(t)
}

/** The trade's P&L on the page's basis — what wins, losses and ratios read. */
export function tradePnlOn(t: StrategyTrade, basis: PnlBasis): number {
  return basis === 'gross' ? tradePnlGross(t) : tradePnl(t)
}

/** The fee on record for the trade; 0 when there is none. */
export function tradeFee(t: StrategyTrade): number {
  return t.exchange_fee === null || t.exchange_fee === undefined
    ? 0
    : Number(t.exchange_fee) || 0
}

/** Robustly parse a MySQL datetime / ISO string to a Date (null on failure). */
export function parseTradeDate(raw: string): Date | null {
  if (!raw) return null
  const d = new Date(raw.includes('T') ? raw : raw.replace(' ', 'T'))
  return Number.isNaN(d.getTime()) ? null : d
}

/**
 * The UTC calendar day a trade closed on, YYYY-MM-DD ('' when unreadable) —
 * the day every P&L calendar on the platform files a trade under.
 *
 * Not `parseTradeDate(..).toISOString()`: the API sends UTC datetimes with no
 * zone, which parseTradeDate reads as the reader's LOCAL time, so the
 * strategy heatmap filed a 03:00 UTC close under the day before for anyone
 * east of UTC (Manila: everything before 08:00 UTC).
 */
export function utcDay(raw: string): string {
  const d = parseUtc(raw)
  return d ? d.toISOString().slice(0, 10) : ''
}

/**
 * The month the strategy calendar opens on: the month of the LATEST day with
 * a close in `daily` (UTC day keys), as a local Date on the 1st — the value
 * the calendar steps through. A page filtered to "Last month" used to open on
 * an empty current month while the coin panel beside it showed last month
 * (Dima, 2026-12-07: "the calendar cannot change month"). No closes → `now`'s
 * month.
 */
export function calendarOpenMonth(daily: Record<string, number>, now: Date = new Date()): Date {
  const days = Object.keys(daily).sort()
  const last = days[days.length - 1]
  const m = last ? /^(\d{4})-(\d{2})-\d{2}$/.exec(last) : null
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, 1)
  return new Date(now.getFullYear(), now.getMonth(), 1)
}

export interface EquityPoint {
  index: number
  date: string
  /** Cumulative P&L after fees. */
  cumulative: number
  /** ...and before. */
  cumulativeGross: number
}

export interface StrategyStats {
  key: string
  totalTrades: number
  wins: number
  losses: number
  winrate: number
  /** After fees. */
  totalPnl: number
  /** Before fees (hover). */
  totalPnlGross: number
  fees: number
  grossWin: number
  grossLoss: number
  /** null = no losing trades yet ("∞"). */
  profitFactor: number | null
  maxDrawdown: number
  sharpe: number
  avgWin: number
  avgLoss: number
  equitySeries: EquityPoint[]
  tickers: string[]
  /**
   * The exchanges the MEASURED trades were on (lower-case kinds, unsorted —
   * the card orders and labels them). Until 2026-11-27 the card printed
   * "Binance" for every strategy, whatever venue it traded.
   */
  exchanges: string[]
}

/** The venue a trade's row came from; an API older than the field means Binance. */
export function tradeExchange(t: StrategyTrade): string {
  return (t.exchange || 'binance').toLowerCase()
}

/** Group trades by their raw strategy tag (assumed pre-filtered non-empty). */
export function groupTradesByStrategy(
  trades: StrategyTrade[],
): Map<string, StrategyTrade[]> {
  const map = new Map<string, StrategyTrade[]>()
  for (const t of trades) {
    const key = t.strategy.trim()
    if (!key) continue
    const list = map.get(key)
    if (list) list.push(t)
    else map.set(key, [t])
  }
  return map
}

/**
 * Compute per-strategy performance from its trades (ascending close date),
 * optionally excluding tickers. `tickers` always reflects ALL trades so the
 * exclude chips stay visible while excluded. Both speak `coinKey`, so a coin
 * traded on Binance (LTCUSDT) and MEXC (LTC_USDT) is ONE chip, as in the
 * filter bar.
 */
export function computeStrategyStats(
  key: string,
  allTrades: StrategyTrade[],
  excluded: Set<string>,
  basis: PnlBasis = 'net',
): StrategyStats {
  const tickers = Array.from(
    new Set(allTrades.map((t) => coinKey(t.symbol)).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b))

  const trades = excluded.size
    ? allTrades.filter((t) => !excluded.has(coinKey(t.symbol)))
    : allTrades

  let cumulative = 0
  let cumulativeGross = 0
  let running = 0
  let fees = 0
  let peak = 0
  let maxDrawdown = 0
  const equitySeries: EquityPoint[] = []
  const winPnls: number[] = []
  const lossPnls: number[] = []
  const pnlValues: number[] = []

  const settled = trades.filter((t) => !isPending(t))
  settled.forEach((t, idx) => {
    const pnl = tradePnlOn(t, basis)
    pnlValues.push(pnl)
    cumulative += tradePnl(t)
    cumulativeGross += tradePnlGross(t)
    running += pnl
    fees += tradeFee(t)
    equitySeries.push({ index: idx + 1, date: t.closed_at, cumulative, cumulativeGross })
    peak = Math.max(peak, running)
    maxDrawdown = Math.max(maxDrawdown, peak - running)
    // A win is above zero and a loss below it; a close at exactly $0 is
    // neither — the API's own rule
    // (UserStatsService::tradeRatios). `>= 0` counted those as wins, so a
    // strategy card's win rate sat above the Analytics tile beside it.
    if (pnl > 0) winPnls.push(pnl)
    else if (pnl < 0) lossPnls.push(Math.abs(pnl))
  })

  const totalTrades = trades.length
  const grossWin = winPnls.reduce((s, v) => s + v, 0)
  const grossLoss = lossPnls.reduce((s, v) => s + v, 0)
  const mean = pnlValues.reduce((s, v) => s + v, 0) / (pnlValues.length || 1)
  const variance =
    pnlValues.reduce((s, v) => s + (v - mean) ** 2, 0) / (pnlValues.length || 1)
  const std = Math.sqrt(variance)

  return {
    key,
    totalTrades,
    wins: winPnls.length,
    losses: lossPnls.length,
    winrate: settled.length > 0 ? (winPnls.length / settled.length) * 100 : 0,
    totalPnl: cumulative,
    totalPnlGross: cumulativeGross,
    fees,
    grossWin,
    grossLoss,
    profitFactor: grossLoss > 0 ? grossWin / grossLoss : null,
    maxDrawdown,
    sharpe: std > 0 ? mean / std : 0,
    avgWin: winPnls.length ? grossWin / winPnls.length : 0,
    avgLoss: lossPnls.length ? grossLoss / lossPnls.length : 0,
    equitySeries,
    tickers,
    exchanges: Array.from(new Set(trades.map(tradeExchange))),
  }
}

/**
 * The coins to leave out so that only the `picked` ones are measured: a click
 * on a coin means "show this one" on every strategy screen (Dima, 2026-12-28).
 * Nothing picked, or nothing picked that is still in view, leaves none out, so
 * a view can never be emptied by its own chips.
 */
export function coinsLeftOut(tickers: readonly string[], picked: ReadonlySet<string>): Set<string> {
  const out = tickers.filter((t) => !picked.has(t))
  return new Set(out.length < tickers.length ? out : [])
}

/**
 * Every strategy's card, best first. `picked` = the coins clicked on a card:
 * those alone are measured, and none means every coin (Dima, 2026-12-28:
 * "it should be include"). A picked coin the filter bar has taken out of view
 * is ignored, so a card can never be emptied by its own chips.
 *
 * Cards rank on ALL their coins, never on the pick: ranking on the pick moved
 * the clicked card elsewhere in the grid, which read as it disappearing.
 */
export function strategyCardStats(
  grouped: Map<string, StrategyTrade[]>,
  picked: Record<string, readonly string[]>,
): StrategyStats[] {
  return Array.from(grouped.entries())
    .map(([key, trades]) => {
      const all = computeStrategyStats(key, trades, new Set())
      const leftOut = coinsLeftOut(all.tickers, new Set(picked[key] ?? []))
      return {
        rank: all.totalPnl,
        stats: leftOut.size > 0 ? computeStrategyStats(key, trades, leftOut) : all,
      }
    })
    .sort((a, b) => b.rank - a.rank)
    .map((c) => c.stats)
}

/* ============================================================================
 * Deep detail stats — everything the strategy detail page renders, computed
 * client-side from the same closed-trade set (mirrors the mother's
 * AdminStrategyDetails math). All figures derive from `trades`.
 * ==========================================================================*/

export interface DetailTrade {
  symbol: string
  /** Whose trade (owner name); null when the payload carries none. */
  owner: string | null
  ownerRole: string | null
  /** After fees. */
  pnl: number
  /** Before fees (hover). */
  pnlGross: number
  /** The fee already taken out of `pnl`; null when none is on record. */
  fee: number | null
  closed_at: string
  /** UTC day it closed on (`utcDay`) — the heatmap cell it counts toward. */
  day: string
  /** LONG / SHORT; null from an API older than the field. */
  side: 'LONG' | 'SHORT' | null
  /** Which venue's table the row came from. */
  exchange: string
  /** Closed quantity in coins; null when the payload carries none. */
  size: number | null
  /** The exchange has not reported its result yet: `pnl` is a 0 that means "unknown". */
  pending?: boolean
}

/** The closed quantity as a plain unsigned number, or null when unknown. */
function tradeSize(raw: StrategyTrade['position_amt']): number | null {
  if (raw === null || raw === undefined || raw === '') return null
  const n = Math.abs(Number(raw))
  return Number.isFinite(n) ? n : null
}

/**
 * A day's trades in the order the day list reads them (2026-12-07, "did
 * everyone follow?" at a glance): each MASTER close in time order, each one
 * followed by the other accounts' closes of the same coin and side on the same
 * exchange, every such close under the master close nearest to it in time (the
 * Customers vs Master rule, without its 15-minute limit: this only orders a
 * list); then whatever no master close explains, in time order. A day with no
 * master close is simply time order.
 */
export function masterFirst(trades: DetailTrade[]): DetailTrade[] {
  const at = (t: DetailTrade) => parseUtc(t.closed_at)?.getTime() ?? 0
  const key = (t: DetailTrade) => `${t.exchange}|${coinKey(t.symbol)}|${t.side ?? ''}`
  const byTime = (a: DetailTrade, b: DetailTrade) => at(a) - at(b)

  const masters = trades.filter((t) => t.ownerRole === 'master').sort(byTime)
  const followers = new Map<DetailTrade, DetailTrade[]>(masters.map((m) => [m, []]))
  const unexplained: DetailTrade[] = []
  for (const t of trades) {
    if (t.ownerRole === 'master') continue
    let lead: DetailTrade | null = null
    for (const m of masters) {
      if (key(m) !== key(t)) continue
      if (!lead || Math.abs(at(m) - at(t)) < Math.abs(at(lead) - at(t))) lead = m
    }
    if (lead) followers.get(lead)!.push(t)
    else unexplained.push(t)
  }
  return [
    ...masters.flatMap((m) => [m, ...followers.get(m)!.sort(byTime)]),
    ...unexplained.sort(byTime),
  ]
}

export interface AssetStat {
  ticker: string
  display: string
  color: string
  trades: number
  wins: number
  losses: number
  winrate: number
  /** After fees. */
  totalPnl: number
  /** Before fees (hover). */
  totalPnlGross: number
  avgPnl: number
  profitFactor: number | null
}

export interface DowStat {
  label: string
  pnl: number
  trades: number
  wins: number
  losses: number
}

export interface MonthStat {
  label: string
  pnl: number
  trades: number
}

export interface ConcentrationItem {
  ticker: string
  display: string
  pnl: number
  pctAbs: number
}

export interface RollingPoint {
  index: number
  date: string
  winRate: number
  sharpe: number
}

export interface StrategyDetailStats {
  key: string
  totalTrades: number
  wins: number
  losses: number
  winrate: number
  /** After fees. */
  totalPnl: number
  /** Before fees (hover). */
  totalPnlGross: number
  fees: number
  grossWin: number
  grossLoss: number
  profitFactor: number | null
  maxDrawdown: number
  sharpe: number
  avgWin: number
  avgLoss: number
  bestTrade: number
  worstTrade: number
  maxWinStreak: number
  maxLossStreak: number
  equitySeries: EquityPoint[]
  daily: Record<string, number>
  byAsset: AssetStat[]
  dayOfWeek: DowStat[]
  months: MonthStat[]
  concentration: ConcentrationItem[]
  top3Share: number
  rolling: RollingPoint[]
  tickers: string[]
  trades: DetailTrade[]
}

const DOW_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]
const ROLL_WINDOW = 20

/** Rolling-window win-rate + Sharpe over the ascending trade sequence. */
function computeRolling(pnls: number[], dates: string[]): RollingPoint[] {
  if (pnls.length < ROLL_WINDOW) return []
  const out: RollingPoint[] = []
  for (let i = ROLL_WINDOW - 1; i < pnls.length; i++) {
    const window = pnls.slice(i - ROLL_WINDOW + 1, i + 1)
    const wins = window.filter((p) => p >= 0).length
    const mean = window.reduce((s, v) => s + v, 0) / ROLL_WINDOW
    const variance =
      window.reduce((s, v) => s + (v - mean) ** 2, 0) / ROLL_WINDOW
    const std = Math.sqrt(variance)
    out.push({
      index: i + 1,
      date: dates[i],
      winRate: Number(((wins / ROLL_WINDOW) * 100).toFixed(1)),
      sharpe: Number((std > 0 ? mean / std : 0).toFixed(2)),
    })
  }
  return out
}

/** Full detail stats for one strategy from its closed trades. */
export function computeStrategyDetail(
  key: string,
  allTrades: StrategyTrade[],
): StrategyDetailStats {
  const sorted = [...allTrades].sort(
    (a, b) =>
      (parseTradeDate(a.closed_at)?.getTime() ?? 0) -
      (parseTradeDate(b.closed_at)?.getTime() ?? 0),
  )

  let cumulative = 0
  let cumulativeGross = 0
  let fees = 0
  let peak = 0
  let maxDrawdown = 0
  let bestTrade = -Infinity
  let worstTrade = Infinity
  let maxWinStreak = 0
  let maxLossStreak = 0
  let curWin = 0
  let curLoss = 0
  const equitySeries: EquityPoint[] = []
  const winPnls: number[] = []
  const lossPnls: number[] = []
  const pnlValues: number[] = []
  const pnlDates: string[] = []

  const daily: Record<string, number> = {}
  const detailTrades: DetailTrade[] = []
  const assetMap = new Map<string, DetailTrade[]>()
  const dow: DowStat[] = DOW_LABELS.map((label) => ({
    label, pnl: 0, trades: 0, wins: 0, losses: 0,
  }))
  const months: MonthStat[] = MONTH_LABELS.map((label) => ({
    label, pnl: 0, trades: 0,
  }))

  sorted.forEach((t) => {
    const pnl = tradePnl(t)
    // Listed on its day, but in no ratio: the same rule as computeStrategyStats.
    const pending = isPending(t)
    // One coin across venues (Binance LTCUSDT = MEXC LTC_USDT).
    const symbol = coinKey(t.symbol)
    if (!pending) {
      pnlValues.push(pnl)
      pnlDates.push(t.closed_at)
      cumulative += pnl
      cumulativeGross += tradePnlGross(t)
      fees += tradeFee(t)
      equitySeries.push({ index: equitySeries.length + 1, date: t.closed_at, cumulative, cumulativeGross })
      peak = Math.max(peak, cumulative)
      maxDrawdown = Math.max(maxDrawdown, peak - cumulative)
      bestTrade = Math.max(bestTrade, pnl)
      worstTrade = Math.min(worstTrade, pnl)
    }

    if (pnl > 0) {
      winPnls.push(pnl)
      curWin += 1
      curLoss = 0
      maxWinStreak = Math.max(maxWinStreak, curWin)
    } else if (pnl < 0) {
      lossPnls.push(Math.abs(pnl))
      curLoss += 1
      curWin = 0
      maxLossStreak = Math.max(maxLossStreak, curLoss)
    } else if (!pending) {
      // Flat: neither a win nor a loss, and it ends a run of either.
      curWin = 0
      curLoss = 0
    }

    const day = utcDay(t.closed_at)
    const row: DetailTrade = {
      symbol,
      owner: t.owner_name ?? null,
      ownerRole: t.owner_role ?? null,
      pnl,
      pnlGross: tradePnlGross(t),
      fee: t.exchange_fee === null || t.exchange_fee === undefined ? null : tradeFee(t),
      closed_at: t.closed_at,
      day,
      side: t.side ?? null,
      exchange: t.exchange ?? 'binance',
      size: tradeSize(t.position_amt),
      pending,
    }
    detailTrades.push(row)
    const list = assetMap.get(symbol)
    if (list) list.push(row)
    else assetMap.set(symbol, [row])

    if (day) daily[day] = (daily[day] ?? 0) + pnl
    // Weekday / month read the bare UTC digits as local, so they already
    // bucket by the UTC date — the same days as the calendar above.
    const d = parseTradeDate(t.closed_at)
    if (d) {
      dow[d.getDay()].pnl += pnl
      dow[d.getDay()].trades += 1
      if (pnl > 0) dow[d.getDay()].wins += 1
      else if (pnl < 0) dow[d.getDay()].losses += 1
      months[d.getMonth()].pnl += pnl
      months[d.getMonth()].trades += 1
    }
  })

  const totalTrades = sorted.length
  const grossWin = winPnls.reduce((s, v) => s + v, 0)
  const grossLoss = lossPnls.reduce((s, v) => s + v, 0)
  const mean = pnlValues.reduce((s, v) => s + v, 0) / (pnlValues.length || 1)
  const variance =
    pnlValues.reduce((s, v) => s + (v - mean) ** 2, 0) / (pnlValues.length || 1)
  const std = Math.sqrt(variance)

  // Per-asset breakdown, ranked by P&L
  const byAsset: AssetStat[] = Array.from(assetMap.entries())
    .map(([ticker, list], i) => {
      const wins = list.filter((t) => t.pnl > 0)
      const losses = list.filter((t) => t.pnl < 0)
      const gWin = wins.reduce((s, t) => s + t.pnl, 0)
      const gLoss = losses.reduce((s, t) => s + Math.abs(t.pnl), 0)
      const settled = list.filter((t) => !t.pending).length
      const totalPnl = list.reduce((s, t) => s + t.pnl, 0)
      const totalPnlGross = list.reduce((s, t) => s + t.pnlGross, 0)
      return {
        ticker,
        display: displaySymbol(ticker),
        color: seriesColor(ticker, i),
        trades: list.length,
        wins: wins.length,
        losses: losses.length,
        winrate: settled ? (wins.length / settled) * 100 : 0,
        totalPnl,
        totalPnlGross,
        avgPnl: list.length ? totalPnl / list.length : 0,
        profitFactor: gLoss > 0 ? gWin / gLoss : null,
      }
    })
    .sort((a, b) => b.totalPnl - a.totalPnl)

  // Concentration: share of absolute P&L per ticker
  const sumAbs =
    byAsset.reduce((s, a) => s + Math.abs(a.totalPnl), 0) || 1
  const concentration: ConcentrationItem[] = byAsset.map((a) => ({
    ticker: a.ticker,
    display: a.display,
    pnl: a.totalPnl,
    pctAbs: (Math.abs(a.totalPnl) / sumAbs) * 100,
  }))
  const top3Share =
    (concentration
      .slice(0, 3)
      .reduce((s, i) => s + Math.abs(i.pnl), 0) /
      sumAbs) *
    100

  return {
    key,
    totalTrades,
    wins: winPnls.length,
    losses: lossPnls.length,
    winrate: pnlValues.length > 0 ? (winPnls.length / pnlValues.length) * 100 : 0,
    totalPnl: cumulative,
    totalPnlGross: cumulativeGross,
    fees,
    grossWin,
    grossLoss,
    profitFactor: grossLoss > 0 ? grossWin / grossLoss : null,
    maxDrawdown,
    sharpe: std > 0 ? mean / std : 0,
    avgWin: winPnls.length ? grossWin / winPnls.length : 0,
    avgLoss: lossPnls.length ? grossLoss / lossPnls.length : 0,
    bestTrade: bestTrade === -Infinity ? 0 : bestTrade,
    worstTrade: worstTrade === Infinity ? 0 : worstTrade,
    maxWinStreak,
    maxLossStreak,
    equitySeries,
    daily,
    byAsset,
    dayOfWeek: dow,
    months,
    concentration,
    top3Share,
    rolling: computeRolling(pnlValues, pnlDates),
    tickers: byAsset.map((a) => a.ticker).sort((a, b) => a.localeCompare(b)),
    trades: detailTrades,
  }
}
