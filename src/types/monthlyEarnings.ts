/**
 * GET /admin/insights/monthly-earnings — Admin → Monthly earnings
 * (2026-11-30): every owner's P&L and % per calendar month (UTC) since their
 * first closed trade. Since 2026-12-01 the % is the month's P&L over the
 * account's AVERAGE balance that month, so it always points the same way as
 * the dollars (the P&L calendar keeps its daily method).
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
  /** The month's days' % ADDED, after / before fees — the same figure the
   *  P&L calendar and Performance Analytics show (2026-12-01). Null when no
   *  day had a balance on record. */
  pct: number | null
  pct_gross: number | null
  /** Days left out of the % for having no balance on record (never 0%). */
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
  /** Since the start: dollars summed, and every day's % added. */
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
