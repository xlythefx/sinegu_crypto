import { describe, expect, it } from 'vitest'
import { calendarWeeks, periodLabel, summarisePeriod, type CalendarDayCell } from './calendarPeriods'

const blank: CalendarDayCell = { day: null, iso: '', data: null }

/** A 30-day month starting on a Tuesday: two blanks, then the days given. */
function month(days: Record<number, [net: number, gross: number, pct: number | null]>) {
  const cells: CalendarDayCell[] = [blank, blank]
  for (let d = 1; d <= 30; d++) {
    const v = days[d]
    cells.push({
      day: d,
      iso: `2026-09-${String(d).padStart(2, '0')}`,
      data: v
        ? {
            total: v[0],
            total_gross: v[1],
            pct: v[2],
            pct_gross: v[2] === null ? null : v[2] + 0.1,
            fees: v[1] - v[0],
            trades: [{}, {}],
          }
        : null,
    })
  }
  return cells
}

const SAMPLE = month({ 1: [10, 12, 0.5], 5: [-4, -3, -0.2], 6: [-1, 1, -0.05], 30: [20, 20, null] })

describe('the calendar month by week and as a whole', () => {
  it('makes one week per calendar row, the month’s own days only', () => {
    const weeks = calendarWeeks(SAMPLE, true)
    expect(weeks.map((w) => periodLabel(w.from, w.to))).toEqual([
      'Sep 1 – 5', 'Sep 6 – 12', 'Sep 13 – 19', 'Sep 20 – 26', 'Sep 27 – 30',
    ])
    expect(weeks[0]).toMatchObject({ pnl: 6, pct: 0.3, trades: 4, greenDays: 1, redDays: 1 })
  })

  it('adds the weeks up to the month, in $ and in %', () => {
    const whole = summarisePeriod(SAMPLE, true)!
    const weeks = calendarWeeks(SAMPLE, true)
    expect(whole).toMatchObject({ pnl: 25, pct: 0.25, tradingDays: 4 })
    expect(weeks.reduce((s, w) => s + w.pnl, 0)).toBeCloseTo(whole.pnl, 6)
    expect(weeks.reduce((s, w) => s + (w.pct ?? 0), 0)).toBeCloseTo(whole.pct!, 6)
  })

  it('judges days on the basis in view: a fee can turn a green day red', () => {
    expect(summarisePeriod(SAMPLE, true)).toMatchObject({ greenDays: 2, redDays: 2 })
    expect(summarisePeriod(SAMPLE, false)).toMatchObject({ pnl: 30, greenDays: 3, redDays: 1 })
  })

  it('names the best and worst day', () => {
    const p = summarisePeriod(SAMPLE, true)!
    expect(p.best).toEqual({ iso: '2026-09-30', pnl: 20, pct: null })
    expect(p.worst?.iso).toBe('2026-09-05')
  })

  it('never reads a missing balance as 0%', () => {
    const last = calendarWeeks(SAMPLE, true)[4]
    expect(last).toMatchObject({ pnl: 20, pct: null, unmeasuredDays: 1 })
  })

  it('has nothing to measure in an empty week, and labels a single day', () => {
    expect(calendarWeeks(SAMPLE, true)[2]).toMatchObject({ tradingDays: 0, pct: null, best: null })
    expect(periodLabel('2026-11-30', '2026-11-30')).toBe('Nov 30')
  })
})
