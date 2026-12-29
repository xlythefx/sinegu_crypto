/**
 * Payload of GET /api/analytics.
 *
 * BASIS: the plain key of every P&L figure is BEFORE exchange fees, and each
 * carries its after-fees twin (`*_net`). The page leads with the twin by
 * default (the "Profit shown" switch, after fees since 2026-11-30) and shows
 * the other basis on hover. `fees` is the cost of trading as its own number.
 * See `FeeSummary`.
 */

import type { FeeSummary } from './dashboard'

/** One saved trading day (`daily_returns`) — the P&L calendar cell's figures. */
export interface DailyReturn {
  /** Capital the day started with; 0/null = none on record. */
  start_balance: number | null
  /** P&L after fees. */
  pnl: number
  /** P&L before fees. */
  pnl_gross: number
  /** pnl ÷ start_balance × 100, 2 dp — null when there is no capital. */
  pct: number | null
  pct_gross: number | null
  trades: number
}

export interface DayExtreme {
  date: string
  /** Before fees. */
  pnl: number
  pnl_net: number
}

export type Weekday = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun'

export interface DayOfWeekStat {
  pnl: number
  pnl_net: number
  trades: number
}

export interface MonthlyStat {
  /** 'YYYY-MM', ascending. */
  month: string
  /** Before fees. */
  pnl: number
  pnl_net: number
  fees: number
  trades: number
  win_rate: number
}

export interface SymbolStat {
  symbol: string
  trades: number
  /** Before fees. */
  realized_pnl: number
  realized_pnl_net: number
  fees: number
}

/** One strategy in view (`by_strategy`, 2026-12-22). Plain keys are before
 *  fees, `*_net` after; the % is the strategy's share of each day, added. */
export interface StrategyStat {
  strategy: string
  trades: number
  realized_pnl: number
  realized_pnl_net: number
  fees: number
  return_pct: number | null
  return_pct_net: number | null
  /** Days with no balance on record: left out of the return, never 0%. */
  unmeasured_days: number
  /** In percentage points, positive; null when nothing could be measured. */
  max_drawdown_pct: number | null
  max_drawdown_pct_net: number | null
  win_rate: number | null
  win_rate_net: number | null
  profit_factor: number | null
  profit_factor_net: number | null
  first_close: string
  last_close: string
  days: { date: string; pct: number | null; pct_gross: number | null; pnl: number; pnl_gross: number }[]
}

export interface ExchangeStat {
  exchange: string
  /** Connected accounts on this venue — 0 distinguishes "made nothing" from
   *  "nothing connected here", which otherwise render as the same zeros. */
  accounts: number
  balance: number
  unrealized: number
}

export interface FlowTransaction {
  type: string
  /** In `currency` — dollars for USDT, a coin amount for BNB. */
  amount: number
  /** 'USDT', 'BNB', … Absent from an API older than 2026-11-10 (read as USDT). */
  currency?: string
  /** False for a coin (a BNB fee top-up): listed, but not in the dollar totals. */
  in_totals?: boolean
  date: string
}

export interface CapitalFlows {
  /** Dollar transfers only (USDT and friends) since 2026-11-10. */
  deposits: number
  withdrawals: number
  net_flow: number
  /** Every transfer (an older API sent the last five). */
  count?: number
  /** Newest first. */
  recent: FlowTransaction[]
}

export interface TradeQuality {
  /** Every closed trade, $0 ones included; absent on an older API. */
  trades?: number
  wins: number
  losses: number
  /** Trades that closed at exactly $0; absent on an older API. */
  even?: number
  /** Closed trades still waiting for their result: in no figure below. */
  pending?: number
  win_rate: number
  profit_factor: number | null
  avg_win: number
  avg_loss: number
  largest_win: number
  largest_loss: number
  expectancy: number
}

export interface RiskStats {
  max_drawdown_abs: number
  max_drawdown_pct: number | null
  best_streak: number
  worst_streak: number
  sharpe: number | null
  sortino: number | null
  /** Annualized, already in percent units (e.g. 18.42 = 18.42%). */
  volatility: number | null
  /** 0–100 composite, higher = better; null when sharpe is null. */
  risk_score: number | null
}

export type ChipMode = 'include' | 'exclude'

export interface AnalyticsFilterMeta {
  /** True once any symbol / strategy chip is picked. */
  filtered: boolean
  /** Every symbol in the current exchange + date scope, chips included. */
  available_symbols: string[]
  /** Same, by strategy tag; untagged trades bucket into 'Untagged'. */
  available_strategies: string[]
}

export interface Analytics {
  baseline: number
  current_capital: number
  total_unrealized: number
  /** Before fees. */
  total_realized: number
  total_realized_net: number
  fees: FeeSummary
  total_return_abs: number
  total_return_abs_net: number
  filters: AnalyticsFilterMeta
  trading_days: number
  avg_daily_pnl: number | null
  avg_daily_pnl_net: number | null
  best_day: DayExtreme | null
  worst_day: DayExtreme | null
  /** Realized P&L per day keyed by 'YYYY-MM-DD', ascending — before fees… */
  daily_pnl: Record<string, number>
  /** …and after. */
  daily_pnl_net: Record<string, number>
  /**
   * Capital the account traded on that day — after the day's transfers,
   * before its P&L. Keyed like `daily_pnl`, but with an entry for every day
   * that carried a trade OR a transfer, so a pure deposit day appears here
   * and not there. The denominator of the period return.
   */
  daily_capital: Record<string, number>
  /**
   * The same walk one step later: what each of those days CLOSED on, after
   * its transfers and its P&L (after fees). The Date Range card's balance on
   * its end date. Optional only while an older API is still deployed.
   */
  daily_balance?: Record<string, number>
  /**
   * Estimated commission per day on trades closed before fees were recorded
   * (2026-09-11). Those rows keep their fee-free P&L; the exchange still took
   * the fee, so `daily_balance` already has it deducted — this breaks it out
   * so the Date Range card can show it as its own line. Only days with such a
   * fee. Optional only while an older API is still deployed.
   */
  daily_unrecorded_fees?: Record<string, number>
  /**
   * Net transfer per day, signed — deposit positive, withdrawal negative,
   * netted when both land on one day. Only days that moved money.
   */
  daily_flows: Record<string, number>
  /**
   * The SAVED per-day percentages (`daily_returns` table) — each trading
   * day's after-fees P&L over the balance it started with, exactly the P&L
   * calendar cell. All-time and chip-free for the exchange in scope. The Date
   * Range card's Period Return ADDS these up. Optional while an older API is
   * still deployed.
   */
  daily_returns?: Record<string, DailyReturn>
  /**
   * Only with a ticker / strategy chip on (2026-11-30): the SELECTED trades'
   * daily %, worked out by the API on the same bases as `daily_returns` —
   * each trade over the balance it was sized on, else the day's start.
   */
  daily_pct_filtered?: Record<string, { pct: number | null; pct_gross: number | null }>
  /** Capital held before any recorded transfer — the walk's seed. NOT in `baseline`. */
  initial_deposit?: number
  day_of_week: Record<Weekday, DayOfWeekStat>
  monthly: MonthlyStat[]
  by_symbol: SymbolStat[]
  /** Absent from an API older than 2026-12-22. */
  by_strategy?: StrategyStat[]
  by_exchange: ExchangeStat[]
  flows: CapitalFlows
  /** Win / loss figures and risk ratios before fees… */
  quality: TradeQuality
  risk: RiskStats
  /** …and after (2026-11-30). Optional while an older API is still deployed. */
  quality_net?: TradeQuality
  risk_net?: RiskStats
}
