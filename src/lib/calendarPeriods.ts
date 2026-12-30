/**
 * The P&L calendar's month read by week and as a whole (2026-12-30).
 *
 * Works on the very cells the calendar draws, so a week is one calendar row
 * (Sunday to Saturday, the month's own days only) and the weeks add up to the
 * month. Each day's % is the API's; a period's % is those days ADDED, the one
 * rule every return on the platform follows (see lib/periodReturn).
 *
 * Pure: no React.
 */

/** What both calendars' days carry (the trader's DayPnl, the admin's DailyPnlDay). */
export interface CalendarDayFigures {
  total: number
  total_gross: number
  pct: number | null
  pct_gross: number | null
  fees: number
  trades: unknown[]
}

export interface CalendarDayCell {
  /** Null = a blank before the 1st or after the last day. */
  day: number | null
  iso: string
  data: CalendarDayFigures | null
}

export interface PeriodDayFigure {
  iso: string
  pnl: number
  pct: number | null
}

export interface CalendarPeriod {
  /** First and last day of the period inside the month, YYYY-MM-DD. */
  from: string
  to: string
  /** On the basis asked for. */
  pnl: number
  /** Null = no day in it has a % (no balance on record). */
  pct: number | null
  net: number
  gross: number
  trades: number
  greenDays: number
  redDays: number
  /** Days with at least one closed trade. */
  tradingDays: number
  /** Trading days left out of `pct`: no balance on record. */
  unmeasuredDays: number
  /** Trading days with no exchange fee on record. */
  daysWithoutFee: number
  best: PeriodDayFigure | null
  worst: PeriodDayFigure | null
}

const round2 = (n: number) => Math.round(n * 100) / 100

export function summarisePeriod(
  cells: CalendarDayCell[],
  afterFees: boolean,
): CalendarPeriod | null {
  const own = cells.filter((c) => c.day !== null)
  if (own.length === 0) return null

  const p: CalendarPeriod = {
    from: own[0].iso,
    to: own[own.length - 1].iso,
    pnl: 0,
    pct: null,
    net: 0,
    gross: 0,
    trades: 0,
    greenDays: 0,
    redDays: 0,
    tradingDays: 0,
    unmeasuredDays: 0,
    daysWithoutFee: 0,
    best: null,
    worst: null,
  }
  let pctSum = 0

  for (const { iso, data } of own) {
    if (!data) continue
    const pnl = afterFees ? data.total : data.total_gross
    const pct = (afterFees ? data.pct : data.pct_gross) ?? null
    p.net += data.total
    p.gross += data.total_gross
    p.trades += data.trades.length
    p.tradingDays++
    if (data.fees === 0) p.daysWithoutFee++
    if (pnl > 0) p.greenDays++
    if (pnl < 0) p.redDays++
    if (pct === null) p.unmeasuredDays++
    else pctSum += pct
    if (p.best === null || pnl > p.best.pnl) p.best = { iso, pnl, pct }
    if (p.worst === null || pnl < p.worst.pnl) p.worst = { iso, pnl, pct }
  }

  p.net = round2(p.net)
  p.gross = round2(p.gross)
  p.pnl = afterFees ? p.net : p.gross
  p.pct = p.tradingDays > p.unmeasuredDays ? round2(pctSum) : null
  return p
}

/** One period per calendar row. `cells` start on a Sunday, blanks included. */
export function calendarWeeks(cells: CalendarDayCell[], afterFees: boolean): CalendarPeriod[] {
  const weeks: CalendarPeriod[] = []
  for (let i = 0; i < cells.length; i += 7) {
    const week = summarisePeriod(cells.slice(i, i + 7), afterFees)
    if (week) weeks.push(week)
  }
  return weeks
}

/** "Nov 1 – 7", or "Nov 30" for a row holding a single day. */
export function periodLabel(from: string, to: string): string {
  const start = new Date(`${from}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
  return from === to ? start : `${start} – ${Number(to.slice(8, 10))}`
}
