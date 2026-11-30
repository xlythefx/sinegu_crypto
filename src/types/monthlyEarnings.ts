/**
 * GET /admin/insights/monthly-earnings — Admin → Monthly earnings
 * (2026-11-30): every owner's P&L and % per calendar month (UTC) since their
 * first closed trade. The % is the P&L calendar's figure added up over the
 * month (each trade over the balance it was sized on, else the day's start).
 */

export type EarningsRole = 'master' | 'submaster' | 'customer'

export interface EarningsMoney {
  /** After exchange fees. */
  pnl: number
  /** Before them. */
  pnl_gross: number
  fees: number
  trades: number
}

export interface EarningsCell extends EarningsMoney {
  /** The month's %, after / before fees; null when no day could be measured. */
  pct: number | null
  pct_gross: number | null
  /** Days with a trade but no balance on record (left out of the %). */
  unmeasured_days?: number
}

export interface EarningsRow {
  uni_id: string
  name: string
  role: EarningsRole
  exchanges: string[]
  /** False = every account of theirs in view is disconnected. */
  connected: boolean
  /** Keyed 'YYYY-MM'; a month they closed nothing in is absent. */
  months: Record<string, EarningsCell>
  /** The months added up: dollars summed, the % added (not compounded). */
  total: EarningsCell
}

export interface MonthlyEarningsData {
  exchange: string | null
  /** 'YYYY-MM', ascending. */
  months: string[]
  rows: EarningsRow[]
  /** The customers' dollars per month — no %, which would measure nobody. */
  customers_total: { months: Record<string, EarningsMoney>; total: EarningsMoney }
}
