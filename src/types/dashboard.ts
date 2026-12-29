import type { ExchangeKind } from './exchanges'

/**
 * BASIS. Every money figure and ratio comes both ways: before exchange fees
 * under the plain key, after them as the `*_net` twin (`equity` is the
 * after-fees curve beside `equity_gross`, `cum_net` beside `cum`). Which one
 * a page LEADS with is the "Profit shown" switch (`lib/feeBasis`, after fees
 * by default since 2026-11-30); the other is in the hover breakdown
 * (`components/ui/PnlBreakdown`). Trades before the net-of-fees cutoff have
 * no fee on record, so for them before == after; `FeeSummary` says how many.
 */
export interface FeeSummary {
  /** Exchange fees (commission + funding) we know of, summed. */
  total: number
  trades_with_fee: number
  /** Closed before the fee ledger existed — same figure before and after. */
  trades_without_fee: number
  /** 'YYYY-MM-DD' the ledger starts. */
  since: string
}

export interface EquityPoint {
  date: string
  /** Full event timestamp (ISO 8601). Optional — older responses send only
   *  `date`, and the chart falls back to that day's local midnight. */
  at?: string
  /** After fees: ends on the balance the exchange reports. */
  equity: number
  /** Before fees: the same walk with each day's fees added back, so it ends
   *  at balance + fees. Absent only on the single-point "nothing closed yet"
   *  curve of an older response. */
  equity_gross?: number
}

export interface CumPoint {
  date: string
  /** Cumulative P&L before fees. */
  cum: number
  /** ...and after. */
  cum_net: number
}

/** One asset or strategy series from /dashboard/summary. */
export interface GroupSeries {
  id: string
  /** Before fees. */
  total: number
  total_net: number
  fees: number
  trades: number
  win_rate: number | null
  profit_factor: number | null
  /** After fees. Optional: an older API sends before fees only. */
  win_rate_net?: number | null
  profit_factor_net?: number | null
  /** by_asset only: the strategy of the coin's latest trade (an open one
   *  first), null when none is on record. It may be switched off since. */
  strategy?: string | null
  curve: CumPoint[]
}

export interface DashboardMetrics {
  /** Realized + unrealized, after fees. */
  net_pnl: number
  /** Realized + unrealized, before fees — the rail's headline. */
  gross_pnl: number
  fees: number
  win_rate: number | null
  profit_factor: number | null
  expectancy: number | null
  avg_rr: number | null
  max_drawdown: number
  sharpe: number | null
  /** The same ratios after fees. Optional: an older API sends before fees only. */
  win_rate_net?: number | null
  profit_factor_net?: number | null
  expectancy_net?: number | null
  avg_rr_net?: number | null
  max_drawdown_net?: number
  sharpe_net?: number | null
  trades: number
}

export interface CommissionRow {
  exchange: string
  amount: number
}

export interface PnlBreakdown {
  daily: number
  weekly: number
  monthly: number
}

export interface DashboardSummary {
  /** The scope this was computed for: 'all' or one venue (the top-bar pill). */
  exchange: 'all' | ExchangeKind
  /** The venues pooled into it — one entry under a venue filter. */
  exchanges: ExchangeKind[]
  /** Connected accounts inside that scope; 0 under a venue filter means
   *  "nothing connected on that exchange", not an emptied account. */
  accounts: number
  /** How many of `accounts` trade test funds (testnet / demo). Equal to
   *  `accounts` = the card is demo money. Optional: older APIs omit it. */
  demo_accounts?: number
  equity: number
  balance: number
  /** After fees — the figure beside a list of trades (Positions page). */
  realized_pnl: number
  /** Before fees — the dashboard's headline. */
  realized_pnl_gross: number
  unrealized_pnl: number
  total_pnl: number
  total_pnl_gross: number
  fees: FeeSummary
  net_deposits: number
  equity_curve: EquityPoint[]
  /** The level the curve started at, before its first day's trades. */
  equity_open?: number
  metrics: DashboardMetrics
  /** Realized P&L per day, keyed by YYYY-MM-DD (after fees). */
  daily_pnl: Record<string, number>
  daily_pnl_gross: Record<string, number>
  by_asset: GroupSeries[]
  by_strategy: GroupSeries[]
  hwm: number
  /**
   * The fee building up in the RUNNING month ("if the month ended now"), per
   * venue we bill on. `estimate: false` = this account is not billed (staff,
   * the master, a venue not invoiced yet) or the figure could not be worked
   * out; `note` says which. Both are absent on an API from before 2026-12-19,
   * whose `total` summed invoices for a month that had none yet — always $0.
   */
  commissions: {
    total: number
    month: string
    rows: CommissionRow[]
    estimate?: boolean
    note?: string
  }
  /** Today / 7d / month-to-date, before fees… */
  pnl_breakdown: PnlBreakdown
  /** …after fees, and the fees themselves, same keys. */
  pnl_breakdown_net: PnlBreakdown
  pnl_breakdown_fees: PnlBreakdown
  /** The % shown beside those dollars: the days' % added per window.
   *  Optional: an API from before 2026-12-01 does not send it. */
  returns?: PeriodReturns
  /** The coins every trade figure is narrowed to ([] = every coin) — the
   *  dashboard's coin filter. Optional: older APIs send neither field. */
  coins?: string[]
  /** Every coin the account traded or holds, never narrowed by the pick. */
  coin_list?: CoinListEntry[]
}

/** One coin in the dashboard's coin filter. */
export interface CoinListEntry {
  /** LTCUSDT — the key the filter sends (LTC_USDT reads the same). */
  key: string
  /** As stored on the first trade seen (LTCUSDT or LTC_USDT). */
  symbol: string
  /** Closed trades. */
  trades: number
  /** Their P&L after fees… */
  pnl: number
  /** …and before. */
  pnl_gross: number
  /** A position on it is open now. */
  open: boolean
}

/** One point of a per-asset cumulative-P&L curve. */
export interface AssetEquityPoint {
  date: string
  /** Before fees. */
  cumulative: number
  cumulative_net: number
}

/** One asset's trade figures on one basis (before or after exchange fees). */
export interface AssetPerformanceStats {
  wins: number
  losses: number
  winrate: number
  total_pnl: number
  /** null = no losing trades yet ("Perfect"). */
  profit_factor: number | null
  max_drawdown: number
  avg_win: number
  avg_loss: number
  largest_win: number
  largest_loss: number
  max_win_streak: number
  /** The coin's return %: its trades' shares of their days' % added, so
   *  the coins add up to the account's. Optional on an older API. */
  return_pct?: number | null
  /** The deepest fall of that return from its high, in % points. */
  max_drawdown_pct?: number | null
}

/** Per-asset metrics row from /dashboard/asset-performance: the plain keys
 *  are before fees, `net` the same figures after them. */
export interface AssetPerformanceRow extends AssetPerformanceStats {
  ticker: string
  total_trades: number
  total_pnl_net: number
  fees: number
  /** Optional: an older API sends before fees only. */
  net?: AssetPerformanceStats
  equity_series: AssetEquityPoint[]
}

export interface AssetPerformanceData {
  balance: number
  assets: AssetPerformanceRow[]
}

/**
 * Where a closed trade's `exchange_fee` came from.
 *  - `null`        nothing was taken out of `realized_pnl` (a gross row —
 *                  closed before the net-of-fees cutoff, or fee still unknown)
 *  - `'estimated'` the API's flat-rate estimate; the exchange's receipts have
 *                  not been matched yet (minutes, normally), or cannot be
 *  - `'actual'`    commission + funding summed from the exchange's receipts
 *  - `'manual'`    an admin typed the P&L by hand; automatic updates stop
 * Customers see only the amount and an "est." tag while `'estimated'`; the
 * other words are admin-only.
 */
export type FeeSource = 'estimated' | 'actual' | 'manual' | null

/** One closed trade within a calendar day (from /dashboard/daily-pnl). */
export interface DayTrade {
  /** `{exchange}_pastpositions.id` — names the row for an admin correction,
   *  together with `exchange` (ids repeat across the per-exchange tables). */
  id: number
  exchange: ExchangeKind
  symbol: string
  position_side: string
  position_amt: number
  /** After fees. Null = the exchange has not reported this close's P&L yet
   *  (never a 0 that would print as a green "+$0.00" trade). */
  realized_pnl: number | null
  /** What this trade added to its day's %, after / before fees. The day's
   *  trades add up to its cell. Absent on an older API. */
  pct?: number | null
  pct_gross?: number | null
  /** Already deducted from `realized_pnl`; null on a gross row. */
  exchange_fee: number | null
  fee_source: FeeSource
  exit_price: number | null
  side: string
  strategy: string | null
  closed_at: string
}

/** One day's aggregate + its trades. The calendar keeps AFTER fees as its
 *  headline — a cell is what landed that day — with before fees on hover. */
export interface DayPnl {
  /** After fees. */
  total: number
  total_gross: number
  /** The balance the day STARTED with (after its transfers, before its
   *  trades) — the denominator of `pct`. Null when no capital is on record. */
  start_balance: number | null
  /** `total` over `start_balance`, in percent; null without a balance. */
  pct: number | null
  /** `total_gross` over the same balance. */
  pct_gross: number | null
  fees: number
  /** After fees. A close with no P&L yet is neither. */
  wins: number
  losses: number
  /** The same count before fees (a trade can win on price and lose to its
   *  fee). Absent on an API from before 2026-12-19. */
  wins_gross?: number
  losses_gross?: number
  trades: DayTrade[]
}

/** GET /dashboard/daily-pnl — closed P&L keyed by YYYY-MM-DD. */
export type DailyPnlMap = Record<string, DayPnl>

/** Row from /binance/positions (decimals arrive as strings from MySQL). */
export interface OpenPosition {
  id: number
  /** Which venue's table the row came from. */
  exchange: ExchangeKind
  symbol: string
  position_side: string
  position_amt: string
  entry_price: string | null
  mark_price: string | null
  unrealized_profit: string | null
  notional: string | null
  update_time: number | null
  /** The strategy that opened it; null = none on record. */
  strategy?: string | null
}

/** Whether streak sizing set a closed trade's size, recorded at entry (from
 *  2026-10-14 on — older trades carry none). A customer's payload has the
 *  kind, the run and which way the size went; staff payloads add the ladder
 *  step and both sizes, which never reach a trader. */
export interface TradeStreak {
  kind: 'loss' | 'win'
  /** How many in a row when the entry was placed (3 = three losses). */
  run: number | null
  effect: 'smaller' | 'larger' | 'same'
  /** Staff only: the ladder step that applied. */
  step?: number | null
  /** Staff only: the size that step set, before balance scaling. */
  size?: number | null
  /** Staff only: the coin's base size it replaced. */
  base_size?: number | null
}

/** One window's return %, after / before fees: the days' % ADDED (the API's
 *  ReturnCalculator — each trade's P&L over the balance it was sized on).
 *  Null = no day in the window had a balance on record. */
export interface ReturnPct {
  pct: number | null
  pct_gross: number | null
}

/** Today / the last 7 days / this month / all time. */
export interface PeriodReturns {
  daily: ReturnPct
  weekly: ReturnPct
  monthly: ReturnPct
  all: ReturnPct
}

/** Row from /binance/past-positions (decimals arrive as strings from MySQL). */
export interface PastPosition {
  id: number
  /** Which venue's table the row came from. */
  exchange: ExchangeKind
  symbol: string
  position_side: string
  position_amt: string
  entry_price: string | null
  exit_price: string | null
  /** NET of `exchange_fee` — the figure Binance's own Position History shows. */
  realized_pnl: string | null
  /** Commission + funding already deducted from `realized_pnl`; an estimate
   *  until `fee_source` is `'actual'`. */
  exchange_fee: string | null
  fee_source: FeeSource
  side: string
  order_id: number | null
  closed_at: string
  strategy: string | null
  /** Set when a streak step sized this trade's entries; null = normal size.
   *  Optional: an API from before 2026-10-14 does not send it. */
  streak?: TradeStreak | null
  /** This trade's own %, after / before fees: its P&L over the balance it
   *  was sized on. Null = no balance on record. */
  pct?: number | null
  pct_gross?: number | null
}
