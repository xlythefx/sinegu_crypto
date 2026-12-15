/**
 * Admin → Execution quality (2026-12-13): the API's answer, field names as
 * sent (App\Services\Admin\ExecutionQuality). Slippage is in basis points
 * (1 bp = 0.01 %), positive = worse: paid more on a buy, received less on a
 * sale. Times are ms after the signal reached us.
 */

export type ExecutionScope = 'all' | 'master' | 'submaster' | 'customers'
/** `all` = every real-money feed (main + the sub-master's own), the default since 13 Dec 2026. */
export type ExecutionFeed = 'all' | 'main' | 'submaster'
export type ExecutionRole = 'master' | 'customer' | 'submaster' | 'staff'

export interface ExecutionFilters {
  from: string
  to: string
  exchange: string
  coin: string
  type: 'all' | 'entry' | 'exit'
  side: 'all' | 'long' | 'short'
  scope: ExecutionScope
  feed: ExecutionFeed
}

export interface ExecutionSummary {
  signals: number
  fills: number
  notional_usd: number
  /** When the orders LEFT, typical signal: its first and last account (engine times, since 13 Dec 2026). */
  first_order_ms?: number | null
  last_order_ms?: number | null
  /** Median time to an account's first fill. */
  first_fill_ms: number | null
  first_fill_p90_ms: number | null
  /**
   * Median time until the LAST account of a signal had filled, on signals two
   * or more accounts traded (null when the view has none, e.g. the sub-master's own).
   */
  last_fill_ms: number | null
  /** Median time from TradingView firing to us receiving it (alerts with `sent_at`). */
  transit_ms: number | null
  slip_signal_bps: number | null
  slip_arrival_bps: number | null
  move_before_bps: number | null
  spread_bps: number | null
  customers_gap_bps: number | null
  cost_signal_usd: number | null
  cost_arrival_usd: number | null
  fills_with_quote: number
}

/**
 * Where the price difference comes from, on fills with a quote on arrival
 * (13 Dec 2026 on): `before` the alert reached us + `ours` = `total`.
 */
export interface ExecutionSplit {
  signals: number
  fills: number
  notional_usd: number
  total_bps: number | null
  before_bps: number | null
  ours_bps: number | null
  total_usd: number | null
  before_usd: number | null
  ours_usd: number | null
}

/** How many fills landed in one time band after the signal reached us. */
export interface ExecutionSpeedBucket {
  label: string
  from_ms: number
  to_ms: number | null
  fills: number
}

/** A Monday-to-Sunday UTC week, clipped to the window (`from`, `to`). */
export interface ExecutionWeek {
  week: string
  from: string
  to: string
  signals: number
  fills: number
  notional_usd: number
  first_fill_ms: number | null
  last_fill_ms: number | null
  slip_signal_bps: number | null
  slip_arrival_bps: number | null
  customers_gap_bps: number | null
  cost_signal_usd: number | null
  cost_arrival_usd: number | null
}

/**
 * One group side by side with the others: the master, the sub-master (its
 * own signals, so no master gap) and the customers; other staff only when
 * they traded. The three always come back, zeros when empty.
 */
export interface ExecutionGroup {
  role: ExecutionRole
  accounts: number
  signals: number
  fills: number
  notional_usd: number
  first_fill_ms: number | null
  slip_signal_bps: number | null
  slip_arrival_bps: number | null
  cost_signal_usd: number | null
  cost_arrival_usd: number | null
  fills_with_quote: number
  /** Against the master on the same signals: customers (and other staff); null for the master and the sub-master. */
  gap_master_bps: number | null
  gap_fills: number
  cost_gap_usd: number | null
}

/** One account owner: their fills against the signal and the master. */
export interface ExecutionAccount {
  uni_id: string
  name: string
  role: ExecutionRole
  exchanges: string[]
  signals: number
  fills: number
  notional_usd: number
  first_fill_ms: number | null
  /** Typical place in line (1 = first to fill). */
  place: number
  slip_signal_bps: number | null
  slip_arrival_bps: number | null
  /** Null for the master (the yardstick) and on signals the master did not fill. */
  gap_master_bps: number | null
  gap_fills: number
  cost_signal_usd: number | null
  /** What the gap to the master cost, in dollars (positive = lost). */
  cost_gap_usd: number | null
}

export interface ExecutionDay {
  day: string
  signals: number
  fills: number
  first_fill_ms: number | null
  first_fill_p90_ms: number | null
  last_fill_ms: number | null
  transit_ms: number | null
  slip_signal_bps: number | null
  master_slip_signal_bps: number | null
  customers_gap_bps: number | null
  cost_signal_usd: number | null
}

export interface ExecutionCoin {
  exchange: string
  coin: string
  signals: number
  fills: number
  notional_usd: number
  first_fill_ms: number | null
  slip_signal_bps: number | null
  slip_arrival_bps: number | null
  move_before_bps: number | null
  spread_bps: number | null
  customers_gap_bps: number | null
  cost_signal_usd: number | null
  cost_arrival_usd: number | null
}

export interface ExecutionPlace {
  place: number
  label: string
  fills: number
  first_fill_ms: number | null
  slip_signal_bps: number | null
  slip_arrival_bps: number | null
  customers_gap_bps: number | null
}

export interface ExecutionSize {
  label: string
  from_usd: number
  to_usd: number | null
  fills: number
  notional_usd: number
  first_fill_ms: number | null
  slip_signal_bps: number | null
  slip_arrival_bps: number | null
  customers_gap_bps: number | null
}

export interface ExecutionWorst {
  trade_log_id: number
  at: string | null
  exchange: string
  coin: string
  action: string
  account: string
  uni_id: string
  role: ExecutionRole
  place: number | null
  notional_usd: number
  price: number
  first_fill_ms: number | null
  slip_signal_bps: number | null
  slip_arrival_bps: number | null
  gap_master_bps: number | null
  cost_signal_usd: number | null
}

/**
 * One account's fill on one signal (2026-12-15), every fill in view, oldest
 * first: the Speed vs price, Heatmap, Forecast and Every fill tabs work from
 * these in the browser. `hour` (0–23) and `weekday` (1 = Monday) are UTC.
 */
export interface ExecutionFill {
  trade_log_id: number
  at: string | null
  day: string
  hour: number
  weekday: number
  exchange: string
  coin: string
  action: string
  account: string
  uni_id: string
  role: ExecutionRole
  /** 1 = first to fill on its signal; `line` = how many accounts filled it. */
  place: number | null
  line: number
  notional_usd: number
  price: number
  first_fill_ms: number | null
  slip_signal_bps: number | null
  slip_arrival_bps: number | null
  gap_master_bps: number | null
  cost_signal_usd: number | null
  cost_arrival_usd: number | null
}

export interface ExecutionData {
  filters: ExecutionFilters
  coins: string[]
  coverage: { signals: number; measured: number; with_quote: number; first_day: string }
  summary: ExecutionSummary
  /** Added 13 Dec 2026 (the Overview tab); optional so an older API still loads. */
  groups?: ExecutionGroup[]
  split?: ExecutionSplit
  speed_buckets?: ExecutionSpeedBucket[]
  daily: ExecutionDay[]
  weekly?: ExecutionWeek[]
  by_coin: ExecutionCoin[]
  by_place: ExecutionPlace[]
  by_size: ExecutionSize[]
  by_account?: ExecutionAccount[]
  worst: ExecutionWorst[]
  /** Added 15 Dec 2026; empty on an older API (the new tabs then say so). */
  fills: ExecutionFill[]
}

/** One account's fill on a Signal Log row. */
export interface TradeLogAccountFill {
  price: number
  firstFillMs: number | null
  slipSignalBps: number | null
  slipArrivalBps: number | null
  gapMasterBps: number | null
  place: number | null
}

/** The Signal Log row's execution: the signal against the market and the master. */
export interface TradeLogExecution {
  signalPrice: number | null
  arrival: { bid: number; ask: number; mid: number; spreadBps: number; quoteMs: number | null } | null
  /** Market at arrival vs the signal's price, positive = moved against us. */
  moveBeforeBps: number | null
  master: {
    account: string
    price: number
    slipSignalBps: number | null
    slipArrivalBps: number | null
    firstFillMs: number | null
  } | null
  fills: number
  firstFillMs: number | null
  lastFillMs: number | null
  slipSignalBps: number | null
  customersGapBps: number | null
  /** By uni_id. */
  accounts: Record<string, TradeLogAccountFill>
}
