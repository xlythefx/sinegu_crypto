/**
 * The figures the Performance Analytics cards work out in the browser, kept
 * in one place and under test (`analyticsFigures.test.ts`).
 *
 * Moved here VERBATIM from the cards on 2026-12-09, so the page's layout can
 * change without touching a single sum. Everything here is pure: no React
 * and no formatting.
 *
 * The return % itself lives in `periodReturn.ts`; this file only calls it.
 * The dates are UTC 'YYYY-MM-DD' keys, like every day key on the page.
 */
import { coinKey } from './chart'
import { periodReturn, type PeriodReturn } from './periodReturn'
import type {
  DailyReturn,
  DayExtreme,
  DayOfWeekStat,
  MonthlyStat,
  SymbolStat,
  TradeQuality,
  Weekday,
} from '../types/analytics'

// ---------------------------------------------------------------- days

/** One day's figures, before and after fees. */
export type DayEntry = [date: string, pnl: number, pnlNet: number]

/** [date, before fees, after fees] per trading day, ascending. A day missing
 *  from the after-fees series reads its before-fees figure. */
export function dayEntries(
  dailyPnl: Record<string, number>,
  dailyPnlNet: Record<string, number>,
): DayEntry[] {
  return Object.entries(dailyPnl)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, pnl]): DayEntry => [date, pnl, dailyPnlNet[date] ?? pnl])
}

/** 'YYYY-MM-DD' of the day before, in UTC like every day key on this page. */
export function dayBefore(iso: string): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) - 86_400_000)
    .toISOString()
    .slice(0, 10)
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

/**
 * The account's first day with a trade or a transfer. It is read off the
 * all-time series (`daily_capital`, `daily_flows`), never the trading days
 * alone, which the page's own date filter has already narrowed.
 */
export function firstActiveDay(
  entries: DayEntry[],
  dailyCapital: Record<string, number>,
  dailyFlows: Record<string, number>,
): string | null {
  let first: string | null = entries[0]?.[0] ?? null
  for (const day of [...Object.keys(dailyCapital), ...Object.keys(dailyFlows)]) {
    if (first === null || day < first) first = day
  }
  return first
}

/** The best and worst day AFTER fees. The API picks them before fees, and on
 *  an after-fees page the two can be different days. */
export function netExtremes(gross: Record<string, number>, net: Record<string, number>) {
  let best: DayExtreme | null = null
  let worst: DayExtreme | null = null
  for (const [date, pnlNet] of Object.entries(net)) {
    const day = { date, pnl: gross[date] ?? pnlNet, pnl_net: pnlNet }
    if (best === null || pnlNet > best.pnl_net) best = day
    if (worst === null || pnlNet < worst.pnl_net) worst = day
  }
  return { best, worst }
}

// ---------------------------------------------------------------- chart buckets

export type ChartPeriod = 'Daily' | 'Weekly' | 'Monthly' | 'All Time'

export interface PnlBucket {
  key: string
  /** Before fees, or the basis in view when the caller swapped the entries. */
  pnl: number
  /** After fees, or the other basis. */
  pnlNet: number
}

/** Aggregate ascending entries into period buckets. */
export function bucketize(entries: DayEntry[], period: ChartPeriod): PnlBucket[] {
  const buckets: PnlBucket[] = []
  for (const [date, pnl, pnlNet] of entries) {
    let key = date
    if (period === 'Monthly') {
      key = date.slice(0, 7)
    } else if (period === 'Weekly') {
      // Week starts Monday
      const d = new Date(`${date}T00:00:00`)
      d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
      key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    }
    const last = buckets[buckets.length - 1]
    if (last && last.key === key) {
      last.pnl += pnl
      last.pnlNet += pnlNet
    } else buckets.push({ key, pnl, pnlNet })
  }
  return buckets
}

// ---------------------------------------------------------------- transfers

export interface TransfersInWindow {
  /** [date, net transfer] per day that moved money inside the dates, ascending. */
  flows: [date: string, amount: number][]
  deposits: number
  withdrawals: number
  net: number
}

/** The Deposits & Withdrawals tab's transfers: only the ones inside the
 *  page's dates, with their totals. */
export function transfersInWindow(
  dailyFlows: Record<string, number>,
  fromDate: string,
  toDate: string,
): TransfersInWindow {
  const flows = Object.entries(dailyFlows)
    .filter(([date, amount]) => amount !== 0 && date >= fromDate && date <= toDate)
    .sort(([a], [b]) => a.localeCompare(b))
  let running = 0
  for (const [, amount] of flows) running += amount
  return {
    flows,
    deposits: flows.reduce((sum, [, a]) => sum + (a > 0 ? a : 0), 0),
    withdrawals: flows.reduce((sum, [, a]) => sum + (a < 0 ? -a : 0), 0),
    net: running,
  }
}

// ---------------------------------------------------------------- date range

export interface RangeInput {
  entries: DayEntry[]
  fromDate: string
  toDate: string
  /** UTC 'YYYY-MM-DD' of today. */
  today: string
  dailyReturns?: Record<string, DailyReturn>
  dailyCapital: Record<string, number>
  filtered: boolean
  dailyPctFiltered?: Record<string, { pct: number | null; pct_gross: number | null }>
  dailyFlows: Record<string, number>
  dailyBalance?: Record<string, number>
  dailyUnrecordedFees?: Record<string, number>
  initialDeposit?: number
  currentCapital?: number
  /** An older API's fallback only. */
  baseline: number
}

export interface RangeFigures {
  /** Realized P&L in the window, before fees… */
  realized: number
  /** …and after. */
  realizedNet: number
  endBalance: number
  startBalance: number | null
  flowsInRange: number
  unrecordedFees: number
  otherChanges: number
  period: PeriodReturn
}

/**
 * The Date Range tab's figures for one window.
 *
 * The percentage is the saved daily percentages ADDED (owner's team,
 * 2026-10-05). Each day's % is its P&L over the balance that day started
 * with (the P&L calendar's own cell), so a +1% day and a +4% day read +5%.
 *
 * A transfer only changes the capital of the days after it, so a September
 * deposit can never move August's figure. One consequence to keep in mind:
 * this does not equal `realized / baseline`. The two figures on the card are
 * a dollar total and a return, not one divided by the other.
 */
export function rangeFigures(input: RangeInput): RangeFigures {
  const {
    entries,
    fromDate,
    toDate,
    today,
    dailyReturns,
    dailyCapital,
    filtered,
    dailyPctFiltered,
    dailyFlows,
    dailyBalance,
    dailyUnrecordedFees,
    initialDeposit,
    currentCapital,
    baseline,
  } = input
  let inRange = 0
  let inRangeNet = 0
  let upToEnd = 0
  for (const [date, pnl, pnlNet] of entries) {
    if (date <= toDate) upToEnd += pnl
    if (date < fromDate || date > toDate) continue
    inRange += pnl
    inRangeNet += pnlNet
  }
  const period = periodReturn(
    entries,
    fromDate,
    toDate,
    dailyReturns,
    dailyCapital,
    filtered,
    dailyPctFiltered,
  )
  // Transfers inside the window, and every transfer after it. They are added
  // in whole cents, so the total equals Capital Flow's net flow to the cent
  // (the API already sends each day in exact cents).
  let centsInRange = 0
  let centsAfter = 0
  for (const [date, amount] of Object.entries(dailyFlows)) {
    const cents = Math.round(amount * 100)
    if (date > toDate) centsAfter += cents
    else if (date >= fromDate) centsInRange += cents
  }
  const flowsInRange = centsInRange / 100
  const flowsAfter = centsAfter / 100
  // Estimated commission on trades closed before fees were recorded. Those
  // trades keep their fee-free P&L, but the balance walk takes the fee off,
  // because the exchange did charge it. So it gets a line of its own.
  // Otherwise the "trading" figure silently carries it and disagrees with the
  // realized P&L beside it (−984 against −157 for August on the master).
  let unrecordedFees = 0
  for (const [date, fee] of Object.entries(dailyUnrecordedFees ?? {})) {
    if (date >= fromDate && date <= toDate) unrecordedFees += fee
  }

  // The balance on a day is the capital walk as that day closed: the seed,
  // plus transfers up to it, plus P&L up to it. Nothing after the day may
  // count. This card used to print the all-time net flow plus P&L to date,
  // so a range ending in August carried September's transfers.
  const balanceOn = (date: string): number | null => {
    if (!dailyBalance) return null
    let last: number | null = null
    for (const [day, value] of Object.entries(dailyBalance)) {
      if (day <= date) last = value
    }
    return last ?? initialDeposit ?? 0
  }
  const walkedEnd = balanceOn(toDate)
  const startBalance = balanceOn(dayBefore(fromDate))
  // A range that ends TODAY prints the exchange's own balance (2026-12-05).
  // The walk is rebuilt from trades and transfers. It drifts from the
  // exchange's balance by whatever the exchange never reported as either
  // (funding, fee differences): the master's page read $109,400.96 here beside
  // Current Capital's $109,082.37. The difference gets its own line, so the
  // card still adds up. Past dates keep the walk, since no other record exists.
  const endsToday = toDate >= today && currentCapital !== undefined && walkedEnd !== null
  const endBalance = endsToday ? currentCapital : walkedEnd
  const otherChanges = endsToday ? currentCapital - (walkedEnd ?? 0) : 0

  return {
    realized: inRange,
    realizedNet: inRangeNet,
    // Older API (no daily_balance): at least take the later transfers back
    // out. It still lacks initial_deposit, which only the API knows.
    endBalance: endBalance ?? baseline - flowsAfter + upToEnd,
    startBalance,
    flowsInRange,
    unrecordedFees,
    otherChanges,
    period,
  }
}

// ---------------------------------------------------------------- small cards

/** Recovery factor: closed profit over the closed-trade drawdown (2026-12-05).
 *  It used to divide closed + OPEN P&L by a drawdown of closed trades, so an
 *  open loss pulled it down (0.07 for a customer whose closed trades read
 *  0.18). Null when there was no drawdown. */
export function recoveryFactor(realizedPnl: number, maxDrawdownAbs: number): number | null {
  const ddAbs = Math.abs(maxDrawdownAbs)
  return ddAbs > 0 ? realizedPnl / ddAbs : null
}

/**
 * What trading added: the balance now, less every dollar put in (the starting
 * balance plus deposits net of withdrawals). It is the sum a reader of the
 * Capital Flow card does in their head: "put in 1,830, holds 2,025".
 */
export function capitalGrowth(currentCapital: number, initialDeposit: number | undefined, netFlow: number) {
  const putIn = (initialDeposit ?? 0) + netFlow
  return { putIn, grown: currentCapital - putIn }
}

/** Deposits' and withdrawals' shares of all money moved, in %. */
export function flowSplit(deposits: number, withdrawals: number) {
  const totalMovement = deposits + withdrawals
  const depPct = totalMovement > 0 ? (deposits / totalMovement) * 100 : 0
  const wdPct = totalMovement > 0 ? 100 - depPct : 0
  return { totalMovement, depPct, wdPct }
}

export const WEEKDAYS: Weekday[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Monday to Sunday with the figure on the page's basis (`shown`), plus the
 *  best and worst weekday by that figure. */
export function weekdayFigures(dayOfWeek: Record<Weekday, DayOfWeekStat>, afterFees: boolean) {
  const days = WEEKDAYS.map((day) => {
    const pnl = dayOfWeek[day]?.pnl ?? 0
    const pnlNet = dayOfWeek[day]?.pnl_net ?? 0
    return {
      day,
      pnl,
      pnlNet,
      /** The bar's figure on this page's basis. */
      shown: afterFees ? pnlNet : pnl,
      trades: dayOfWeek[day]?.trades ?? 0,
    }
  })
  const best = days.reduce((a, b) => (b.shown > a.shown ? b : a), days[0])
  const worst = days.reduce((a, b) => (b.shown < a.shown ? b : a), days[0])
  return { days, best, worst, hasData: days.some((d) => d.trades > 0) }
}

export const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]

/** 'YYYY-MM' of the month before `key`. */
export function prevMonth(key: string): string {
  const y = Number(key.slice(0, 4))
  const m = Number(key.slice(5, 7))
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}

/** 'YYYY-MM' of today, UTC (billing months are UTC). */
export function currentMonthKey(): string {
  return new Date().toISOString().slice(0, 7)
}

/**
 * The 12 months ENDING on the newest month in view (2026-12-05), empty months
 * as zeros. It used to draw Jan–Dec of the newest year, so on 1 January a
 * whole year of history would have dropped to one bar. The newest month is
 * the data's, else `nowKey`.
 */
export function twelveMonths(monthly: MonthlyStat[], afterFees: boolean, nowKey: string = currentMonthKey()) {
  const lastKey = monthly.length > 0 ? monthly[monthly.length - 1].month : nowKey
  const keys: string[] = [lastKey]
  while (keys.length < 12) keys.unshift(prevMonth(keys[0]))

  const byMonth = new Map(monthly.map((m) => [m.month, m]))
  const months = keys.map((key) => {
    const label = MONTH_LABELS[Number(key.slice(5, 7)) - 1] ?? key.slice(5, 7)
    const stat = byMonth.get(key)
    const pnl = stat?.pnl ?? 0
    const pnlNet = stat?.pnl_net ?? 0
    return {
      key,
      label,
      pnl,
      pnlNet,
      /** The bar's figure on this page's basis. */
      shown: afterFees ? pnlNet : pnl,
      fees: stat?.fees ?? 0,
      trades: stat?.trades ?? 0,
    }
  })
  return { keys, months, yearFees: months.reduce((s, m) => s + m.fees, 0) }
}

/** A month's exchange fees as the admin table prints them: before fees less
 *  after fees, to the cent. */
export function monthFee(pnl: number, pnlNet: number): number {
  return Math.round((pnl - pnlNet) * 100) / 100
}

/** Closed trades whose result is in — what a win rate is worked out over. */
export function settledTrades(q: TradeQuality): number {
  return (q.trades ?? q.wins + q.losses) - (q.pending ?? 0)
}

// ---------------------------------------------------------------- coins

/**
 * One row per COIN for the distribution card (2026-12-09). The API groups by
 * the venue's spelling, so a customer on Binance and MEXC got "LTCUSDT" and
 * "LTC_USDT" as two rows that both read "LTC/USDT". Rows with the same
 * `coinKey` are added together, to the cent; the first spelling and position
 * seen are kept, so the API's order holds wherever nothing merges.
 */
export function mergeByCoin(bySymbol: SymbolStat[]): SymbolStat[] {
  const cents = (n: number) => Math.round(n * 100) / 100
  const merged = new Map<string, SymbolStat>()
  for (const s of bySymbol) {
    const key = coinKey(s.symbol)
    const seen = merged.get(key)
    if (!seen) {
      merged.set(key, { ...s })
      continue
    }
    seen.trades += s.trades
    seen.realized_pnl = cents(seen.realized_pnl + s.realized_pnl)
    seen.realized_pnl_net = cents(seen.realized_pnl_net + s.realized_pnl_net)
    seen.fees = cents(seen.fees + s.fees)
  }
  return [...merged.values()]
}
