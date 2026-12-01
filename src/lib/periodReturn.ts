/**
 * The Date Range card's Period Return — the daily percentages ADDED.
 *
 * Owner's team, 2026-10-05: "yesterday 4%, the day before 1% — between the
 * two days I want to see 5%." Each day's percentage is the API's (saved in
 * `daily_returns`; ReturnCalculator — each trade's P&L over the balance it
 * was sized on), and the period is their plain sum. Since 2026-12-01 that is
 * the ONE computation every % on the platform uses: the browser adds the
 * API's days and never divides anything itself, and the compounded figure
 * the breakdown used to show beside the sum is gone.
 *
 * Pure — no React.
 */

import type { DailyReturn } from '../types/analytics'
import type { ReturnPct } from '../types/dashboard'
import type { FeeBasis } from './feeBasis'

export interface PeriodDay {
  date: string
  startBalance: number | null
  /** After fees / before fees. */
  pnl: number
  pnlGross: number
  /** The day's % (after / before fees); null = no capital on record. */
  pct: number | null
  pctGross: number | null
  /** Sum of the measured days' pct up to and including this one… */
  running: number
  /** …and of their before-fees pct. */
  runningGross: number
}

export interface PeriodReturn {
  days: PeriodDay[]
  /** Σ daily % — what the card shows. Null when no day could be measured. */
  added: number | null
  addedGross: number | null
  measured: number
  unmeasured: number
}

const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * @param entries   [date, pnl before fees, pnl after fees], ascending — the
 *                  page's (possibly chip-filtered) trading days
 * @param saved     the saved daily rows; ignored when `filtered`
 * @param capital   balance each day started with — the fallback denominator
 * @param filtered  a ticker/strategy chip is active: a saved day holds EVERY
 *                  trade, so the filtered trades' own daily % is used — the
 *                  API's (`filteredPct`, each trade over the balance it was
 *                  sized on), else the same formula on the day's capital
 */
export function periodReturn(
  entries: [date: string, pnl: number, pnlNet: number][],
  from: string,
  to: string,
  saved: Record<string, DailyReturn> | undefined,
  capital: Record<string, number>,
  filtered: boolean,
  filteredPct?: Record<string, { pct: number | null; pct_gross: number | null }>,
): PeriodReturn {
  const days: PeriodDay[] = []
  let added = 0
  let addedGross = 0
  let measured = 0
  let unmeasured = 0

  for (const [date, pnlGross, pnl] of entries) {
    if (date < from || date > to) continue

    const row = filtered ? undefined : saved?.[date]
    const view = filtered ? filteredPct?.[date] : undefined
    const base = row ? row.start_balance : (capital[date] ?? null)
    let pct: number | null
    let pctGross: number | null
    if (row) {
      pct = row.pct
      pctGross = row.pct_gross
    } else if (view) {
      pct = view.pct
      pctGross = view.pct_gross
    } else {
      // No figure from the API for this day: unmeasured, never a % worked
      // out here (one computation, the API's).
      pct = null
      pctGross = null
    }

    if (pct === null) {
      unmeasured++
    } else {
      measured++
      added += pct
      addedGross += pctGross ?? pct
    }
    days.push({
      date,
      startBalance: base,
      pnl,
      pnlGross,
      pct,
      pctGross,
      running: round2(added),
      runningGross: round2(addedGross),
    })
  }

  const any = measured > 0
  return {
    days,
    added: any ? round2(added) : null,
    addedGross: any ? round2(addedGross) : null,
    measured,
    unmeasured,
  }
}

/**
 * The Period Return of every trading day in an analytics payload — the days
 * the API already narrowed to the page's dates and chips. The Total Return
 * card shows this since 2026-11-30, so it can never disagree with the Date
 * Range tile, the P&L calendar, Monthly earnings or the Telegram recaps.
 *
 * Until then the card divided the range's P&L by deposits − withdrawals EVER,
 * which a withdrawal shrinks: the master's November read +5.0% (an $8,000
 * withdrawal on 20 Nov left $7,579 "committed"), and a customer who took
 * everything out read +594%.
 */
export function periodReturnOfDays(
  dailyPnl: Record<string, number>,
  dailyPnlNet: Record<string, number>,
  saved: Record<string, DailyReturn> | undefined,
  capital: Record<string, number>,
  filtered: boolean,
  filteredPct?: Record<string, { pct: number | null; pct_gross: number | null }>,
): PeriodReturn {
  const entries = Object.entries(dailyPnl)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, gross]): [string, number, number] => [date, gross, dailyPnlNet[date] ?? gross])
  return periodReturn(entries, '0000-01-01', '9999-12-31', saved, capital, filtered, filteredPct)
}

/**
 * The same result read on one basis: after fees (`'net'`, the result as
 * computed) or before them, with every lead figure swapped for its twin. The
 * `*Gross` fields then hold the OTHER basis, which is what the breakdown
 * prints as its second line.
 */
export function periodReturnOnBasis(r: PeriodReturn, basis: FeeBasis): PeriodReturn {
  if (basis === 'net') return r
  return {
    days: r.days.map((d) => ({
      ...d,
      pnl: d.pnlGross,
      pnlGross: d.pnl,
      pct: d.pctGross,
      pctGross: d.pct,
      running: d.runningGross,
      runningGross: d.running,
    })),
    added: r.addedGross,
    addedGross: r.added,
    measured: r.measured,
    unmeasured: r.unmeasured,
  }
}

/**
 * One window of the API's `returns` (dashboard / admin summary) on the basis
 * in view — the days' % added, never worked out here. Null = nothing to
 * show (no balance on record, or an API from before 2026-12-01).
 */
export function returnOnBasis(r: ReturnPct | undefined, afterFees: boolean): number | null {
  if (!r) return null
  return afterFees ? r.pct : r.pct_gross
}

/** The % the trades in view add up to: each trade's share of its day,
 *  summed. Null when none of them carries one. */
export function sumTradePcts(trades: { pnlPct: number | null }[]): number | null {
  const pcts = trades.map((t) => t.pnlPct).filter((p): p is number => p !== null)
  return pcts.length ? round2(pcts.reduce((a, b) => a + b, 0)) : null
}

/**
 * Mirror of the API's ReturnCalculator::maxDrawdown: the deepest fall of the
 * running sum of a series of % (days or trades, oldest first) from its high
 * so far, in percentage points — the same curve Total Return draws. Positive;
 * 0 = it never fell. Nulls are skipped.
 */
export function maxDrawdownOfPcts(pcts: (number | null)[]): number {
  let sum = 0
  let peak = 0
  let worst = 0
  for (const p of pcts) {
    if (p === null) continue
    sum += p
    peak = Math.max(peak, sum)
    worst = Math.max(worst, peak - sum)
  }
  return round2(worst)
}
