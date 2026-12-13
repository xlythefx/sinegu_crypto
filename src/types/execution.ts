/**
 * Admin → Execution quality (2026-12-13): the API's answer, field names as
 * sent (App\Services\Admin\ExecutionQuality). Slippage is in basis points
 * (1 bp = 0.01 %), positive = worse: paid more on a buy, received less on a
 * sale. Times are ms after the signal reached us.
 */

export type ExecutionScope = 'all' | 'master' | 'customers'
export type ExecutionFeed = 'main' | 'submaster' | 'all'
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
  /** Median time to an account's first fill. */
  first_fill_ms: number | null
  first_fill_p90_ms: number | null
  /** Median time until the LAST account of a signal had filled. */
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

export interface ExecutionData {
  filters: ExecutionFilters
  coins: string[]
  coverage: { signals: number; measured: number; with_quote: number; first_day: string }
  summary: ExecutionSummary
  daily: ExecutionDay[]
  by_coin: ExecutionCoin[]
  by_place: ExecutionPlace[]
  by_size: ExecutionSize[]
  worst: ExecutionWorst[]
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
