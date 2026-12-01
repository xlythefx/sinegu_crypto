import { basisLabel, type FeeBasis } from './feeBasis'
import { XS, colName, type XlsxCell, type XlsxSheet } from './xlsx'
import type { CsvValue } from './csv'
import { fmtSignedMoney, fmtSignedPct } from './format'
import type {
  EarningsCell,
  EarningsMoney,
  EarningsRole,
  EarningsRow,
  MonthlyEarningsData,
} from '../types/monthlyEarnings'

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
 * The hover on a cell's %: what it is, and why it can point the other way
 * from the dollars (2026-12-01: the days' % added, one computation everywhere).
 */
export function pctWorking(cell: EarningsCell, basis: FeeBasis): string | null {
  const v = cellOnBasis(cell, basis)
  if (v.pct === null) return null
  const sign =
    v.pct !== 0 && v.pnl !== 0 && Math.sign(v.pct) !== Math.sign(v.pnl)
      ? ` It points the other way from ${fmtSignedMoney(v.pnl)} because money was added or taken out during the month: the days with the bigger balance moved the dollars more.`
      : ''
  const missing = cell.unmeasured_days ? ` ${cell.unmeasured_days} day(s) with no balance on record are left out.` : ''
  return `${fmtSignedPct(v.pct, 2)} = each day's % added (each trade's profit over the balance it was sized on), the same figure as the P&L calendar.${sign}${missing}`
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

const VENUE: Record<string, string> = { binance: 'Binance', mexc: 'MEXC', bybit: 'Bybit' }

/**
 * The page's table as a workbook — the rows on screen (filters applied), on
 * the basis in view: "Earnings" ($ and % per month, oldest first, then the
 * total), "Average balance" (what each % is measured on), "Trades", "Notes".
 */
export function earningsWorkbook(
  data: MonthlyEarningsData,
  rows: EarningsRow[],
  basis: FeeBasis,
  opts: { exchangeLabel: string; exportedOn: string; customersTotal: boolean },
): XlsxSheet[] {
  const months = data.months
  const label = basisLabel(basis)
  const head: (XlsxCell | string | null)[] = [
    { v: 'User', s: XS.header }, { v: 'Role', s: XS.header }, { v: 'Exchanges', s: XS.header },
  ]
  const sub: (XlsxCell | string | null)[] = [{ v: null, s: XS.header }, { v: null, s: XS.header }, { v: null, s: XS.header }]
  const merges = ['A4:A5', 'B4:B5', 'C4:C5']
  ;[...months.map(monthLabel), 'Total'].forEach((title, i) => {
    const c = 3 + i * 2
    head.push({ v: title, s: XS.header }, { v: null, s: XS.header })
    sub.push({ v: 'Profit $', s: XS.header }, { v: 'Return %', s: XS.header })
    merges.push(`${colName(c)}4:${colName(c + 1)}4`)
  })

  const pair = (cell: EarningsCell | undefined): XlsxCell[] => {
    if (!cell) return [{ v: '—' }, { v: '—' }]
    const v = cellOnBasis(cell, basis)
    return [{ v: v.pnl, s: XS.money }, { v: v.pct, s: XS.pct }]
  }
  const body: (XlsxCell | string | number | null)[][] = rows.map((r) => [
    { v: r.name + (r.connected ? '' : ' (disconnected)'), s: XS.bold },
    ROLE_LABEL[r.role],
    r.exchanges.map((x) => VENUE[x] ?? x).join(', '),
    ...months.flatMap((m) => pair(r.months[m])),
    ...pair(r.total),
  ])
  if (opts.customersTotal) {
    const money = (m: EarningsMoney | undefined): XlsxCell[] =>
      m && m.trades > 0 ? [{ v: moneyOnBasis(m, basis), s: XS.moneyBold }, { v: null }] : [{ v: '—' }, { v: null }]
    body.push([
      { v: 'Customers, all together (dollars only)', s: XS.bold },
      null,
      null,
      ...months.flatMap((m) => money(data.customers_total.months[m])),
      ...money(data.customers_total.total),
    ])
  }

  const earnings: XlsxSheet = {
    name: 'Earnings',
    rows: [
      [{ v: `Pixel Alpha — earnings by month (${label})`, s: XS.bold }],
      [{ v: `Exchange: ${opts.exchangeLabel} · exported ${opts.exportedOn} · months are UTC calendar months · see Notes`, s: XS.note }],
      [],
      head,
      sub,
      ...body,
    ],
    widths: [30, 12, 16, ...Array((months.length + 1) * 2).fill(13)],
    freeze: { rows: 5, cols: 1 },
    merges,
  }

  const trades: XlsxSheet = {
    name: 'Trades',
    rows: [
      [{ v: 'Closed trades per month', s: XS.bold }],
      [],
      [{ v: 'User', s: XS.header }, ...months.map((m) => ({ v: monthLabel(m), s: XS.header })), { v: 'Total', s: XS.header }],
      ...rows.map((r) => [
        { v: r.name, s: XS.bold },
        ...months.map((m) => (r.months[m] ? { v: r.months[m].trades, s: XS.int } : { v: '—' })),
        { v: r.total.trades, s: XS.int },
      ]),
    ],
    widths: [30, ...Array(months.length + 1).fill(13)],
    freeze: { rows: 3, cols: 1 },
  }

  const notes: XlsxSheet = {
    name: 'Notes',
    rows: [
      [{ v: 'How to read this', s: XS.bold }],
      [{ v: `Profit $ — the profit from trades closed that month, ${label}.`, s: XS.note }],
      [{ v: 'Return % — each trade’s profit over the balance it was sized on, added up per day (UTC), and the month’s days added. The same figure as the P&L calendar, Performance Analytics and the Telegram recaps.', s: XS.note }],
      [{ v: 'Deposits and withdrawals are never profit or loss, and never move a %: money taken out makes later trades smaller in dollars, not in %. In a month with a big deposit or withdrawal the % can point the other way from the $.', s: XS.note }],
      [{ v: 'Total — every day since the start, added.', s: XS.note }],
      [{ v: 'Trades closed before 11 Sep 2026 have no exchange fee on record, so before and after fees are the same for them.', s: XS.note }],
      [{ v: 'Real-money accounts only; disconnected accounts included. The customers’ total row is dollars only — a % pooled across separate customers would measure nobody.', s: XS.note }],
    ],
    widths: [120],
  }

  return [earnings, trades, notes]
}

/**
 * The same rows as a CSV for sorting and pivoting: one line per user per
 * month (oldest first), then their "Since start" line, BOTH fee bases side
 * by side (so the file does not depend on the switch), plain numbers.
 */
export function earningsCsv(data: MonthlyEarningsData, rows: EarningsRow[]): CsvValue[][] {
  const out: CsvValue[][] = [[
    'User', 'Role', 'Exchanges', 'Status', 'Month',
    'Profit after fees ($)', 'Profit before fees ($)', 'Exchange fees ($)',
    'Return after fees (%)', 'Return before fees (%)', 'Trades',
  ]]
  for (const r of rows) {
    const who: CsvValue[] = [
      r.name, ROLE_LABEL[r.role], r.exchanges.map((x) => VENUE[x] ?? x).join(' + '),
      r.connected ? 'Connected' : 'Disconnected',
    ]
    const line = (month: string, c: EarningsCell): CsvValue[] => [
      ...who, month, c.pnl, c.pnl_gross, c.fees, c.pct, c.pct_gross, c.trades,
    ]
    for (const m of data.months) {
      const c = r.months[m]
      if (c) out.push(line(m, c))
    }
    out.push(line('Since start', r.total))
  }
  return out
}
