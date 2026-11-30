import type { FeeBasis } from './feeBasis'
import type { EarningsCell, EarningsMoney, EarningsRole, EarningsRow } from '../types/monthlyEarnings'

/**
 * Pure helpers for Admin → Monthly earnings — no React.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** '2026-11' → 'Nov 2026'. */
export function monthLabel(key: string): string {
  const m = Number(key.slice(5, 7))
  return `${MONTHS[m - 1] ?? key.slice(5, 7)} ${key.slice(0, 4)}`
}

/** A cell's $ and % on the basis in view. */
export function cellOnBasis(cell: EarningsCell, basis: FeeBasis): { pnl: number; pct: number | null } {
  return basis === 'net'
    ? { pnl: cell.pnl, pct: cell.pct }
    : { pnl: cell.pnl_gross, pct: cell.pct_gross }
}

/** A total's $ on the basis in view (the customers' row has no %). */
export function moneyOnBasis(m: EarningsMoney, basis: FeeBasis): number {
  return basis === 'net' ? m.pnl : m.pnl_gross
}

/**
 * The $ and the % point different ways — a month when a lot of money moved in
 * or out: the % measures each day on the money in the account that day, the
 * dollars just add up. Both true; the page tints the cell and says why.
 */
export function signsDisagree(pnl: number, pct: number | null): boolean {
  return pct !== null && Math.abs(pnl) >= 0.01 && Math.abs(pct) >= 0.01 && Math.sign(pnl) !== Math.sign(pct)
}

export type EarningsShow = 'all' | 'customers' | 'house'

export function showRow(row: EarningsRow, show: EarningsShow, q: string): boolean {
  if (show === 'customers' && row.role !== 'customer') return false
  if (show === 'house' && row.role === 'customer') return false
  return !q || row.name.toLowerCase().includes(q.toLowerCase())
}

export const ROLE_LABEL: Record<EarningsRole, string> = {
  master: 'Master',
  submaster: 'Sub-master',
  customer: 'Customer',
}
