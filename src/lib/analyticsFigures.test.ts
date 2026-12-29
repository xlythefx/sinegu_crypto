import { describe, expect, it } from 'vitest'
import {
  bucketize,
  capitalGrowth,
  dayBefore,
  dayEntries,
  firstActiveDay,
  flowSplit,
  mergeByCoin,
  monthFee,
  netExtremes,
  rangeFigures,
  recoveryFactor,
  settledTrades,
  transfersInWindow,
  twelveMonths,
  weekdayFigures,
  type RangeInput,
} from './analyticsFigures'
import type { DailyReturn, DayOfWeekStat, MonthlyStat, SymbolStat, TradeQuality, Weekday } from '../types/analytics'

// Every expected figure below is worked out by hand from the rules, never
// copied from the code under test.

const saved = (start: number, pnl: number, pnlGross: number, pct: number, pctGross: number): DailyReturn => ({
  start_balance: start,
  pnl,
  pnl_gross: pnlGross,
  pct,
  pct_gross: pctGross,
  trades: 1,
})

/**
 * A small account. $1,000 was held before any recorded transfer, then:
 * - 1 Sep: +$500 deposit, so the balance is 1,500.
 * - 2 Sep: +30 before fees, +28 after (1,528).
 * - 5 Sep: −10 before fees, −11 after (1,517).
 * - 10 Sep: −$200 withdrawal (1,317).
 * - 12 Sep: +20.50 before fees, +19.75 after (1,336.75).
 * - 1 Oct: +$100.25 deposit (1,437).
 */
const dailyPnl = { '2026-09-02': 30, '2026-09-05': -10, '2026-09-12': 20.5 }
const dailyPnlNet = { '2026-09-02': 28, '2026-09-05': -11, '2026-09-12': 19.75 }
const account: Omit<RangeInput, 'fromDate' | 'toDate'> = {
  entries: dayEntries(dailyPnl, dailyPnlNet),
  today: '2026-12-09',
  dailyReturns: {
    '2026-09-02': saved(1500, 28, 30, 1.87, 2.0), // 28 / 1,500
    '2026-09-05': saved(1528, -11, -10, -0.72, -0.65), // −11 / 1,528
    '2026-09-12': saved(1317, 19.75, 20.5, 1.5, 1.56), // 19.75 / 1,317
  },
  dailyCapital: { '2026-09-02': 1500, '2026-09-05': 1528, '2026-09-12': 1317 },
  filtered: false,
  dailyFlows: { '2026-09-01': 500, '2026-09-10': -200, '2026-10-01': 100.25 },
  dailyBalance: {
    '2026-09-01': 1500,
    '2026-09-02': 1528,
    '2026-09-05': 1517,
    '2026-09-10': 1317,
    '2026-09-12': 1336.75,
    '2026-10-01': 1437,
  },
  dailyUnrecordedFees: { '2026-09-02': 1.5 },
  initialDeposit: 1000,
  currentCapital: 1450,
  baseline: 400.25,
}

describe('rangeFigures: the Date Range tab', () => {
  it('measures a past window on the walked balances', () => {
    const r = rangeFigures({ ...account, fromDate: '2026-09-02', toDate: '2026-09-10' })
    expect(r.realized).toBe(20) // 30 − 10
    expect(r.realizedNet).toBe(17) // 28 − 11
    expect(r.period.added).toBe(1.15) // 1.87 − 0.72
    expect(r.period.addedGross).toBe(1.35) // 2.00 − 0.65
    expect(r.flowsInRange).toBe(-200) // the withdrawal; October's deposit is after
    expect(r.unrecordedFees).toBe(1.5)
    expect(r.startBalance).toBe(1500) // the close of 1 Sep, the day before
    expect(r.endBalance).toBe(1317) // the close of 10 Sep
    expect(r.otherChanges).toBe(0)
  })

  it("prints the exchange's balance for a window ending today, and the gap as its own line", () => {
    const r = rangeFigures({ ...account, fromDate: '2026-09-11', toDate: '2026-12-09' })
    expect(r.realized).toBe(20.5)
    expect(r.realizedNet).toBe(19.75)
    expect(r.period.added).toBe(1.5)
    expect(r.flowsInRange).toBe(100.25)
    expect(r.startBalance).toBe(1317)
    expect(r.endBalance).toBe(1450) // current capital, not the walk's 1,437
    expect(r.otherChanges).toBe(13) // 1,450 − 1,437
  })

  it('starts from the money held before any transfer when nothing came earlier', () => {
    const r = rangeFigures({ ...account, fromDate: '2026-09-01', toDate: '2026-09-05' })
    expect(r.startBalance).toBe(1000) // initial_deposit
    expect(r.flowsInRange).toBe(500)
    const none = rangeFigures({ ...account, initialDeposit: undefined, fromDate: '2026-09-01', toDate: '2026-09-05' })
    expect(none.startBalance).toBe(0)
  })

  it('adds transfers in whole cents', () => {
    const r = rangeFigures({
      ...account,
      dailyFlows: { '2026-09-03': 0.1, '2026-09-04': 0.2 },
      fromDate: '2026-09-01',
      toDate: '2026-09-30',
    })
    expect(r.flowsInRange).toBe(0.3) // not 0.30000000000000004
  })

  it("an older API's fallback: baseline, less later transfers, plus P&L to the end date", () => {
    const r = rangeFigures({ ...account, dailyBalance: undefined, fromDate: '2026-09-02', toDate: '2026-09-10' })
    expect(r.startBalance).toBeNull()
    // 400.25 − 100.25 (October's deposit) + 20 (P&L before fees up to 10 Sep)
    expect(r.endBalance).toBe(320)
    expect(r.otherChanges).toBe(0)
  })

  it('reads the filtered trades’ own % when a chip is on', () => {
    const r = rangeFigures({
      ...account,
      filtered: true,
      dailyPctFiltered: { '2026-09-02': { pct: 0.4, pct_gross: 0.5 } },
      fromDate: '2026-09-01',
      toDate: '2026-09-10',
    })
    expect(r.period.added).toBe(0.4) // 5 Sep has no filtered figure: unmeasured
    expect(r.period.unmeasured).toBe(1)
  })

  it('a window with no trades has no return, and zero P&L', () => {
    const r = rangeFigures({ ...account, fromDate: '2026-11-01', toDate: '2026-11-30' })
    expect(r.realized).toBe(0)
    expect(r.realizedNet).toBe(0)
    expect(r.period.added).toBeNull()
    expect(r.endBalance).toBe(1437)
  })
})

describe('days', () => {
  it('pairs each day before and after fees, ascending; a missing after-fees day reads before fees', () => {
    expect(dayEntries({ '2026-09-05': 2, '2026-09-01': 1 }, { '2026-09-01': 0.9 })).toEqual([
      ['2026-09-01', 1, 0.9],
      ['2026-09-05', 2, 2],
    ])
  })

  it('the day before, in UTC, across month and year ends', () => {
    expect(dayBefore('2026-03-01')).toBe('2026-02-28')
    expect(dayBefore('2026-01-01')).toBe('2025-12-31')
  })

  it('the first active day is the earliest trade, capital or transfer day', () => {
    expect(firstActiveDay(account.entries, { '2026-08-28': 1000 }, account.dailyFlows)).toBe('2026-08-28')
    expect(firstActiveDay([], {}, {})).toBeNull()
  })

  it('the best and worst day are picked AFTER fees', () => {
    const { best, worst } = netExtremes({ a: 10, b: 12 }, { a: 9, b: -1 })
    expect(best).toEqual({ date: 'a', pnl: 10, pnl_net: 9 }) // b is best before fees
    expect(worst).toEqual({ date: 'b', pnl: 12, pnl_net: -1 })
    expect(netExtremes({}, {})).toEqual({ best: null, worst: null })
  })
})

describe('bucketize', () => {
  // 1 Sep 2026 is a Tuesday; that week starts on Monday 31 Aug.
  const entries = dayEntries(
    { '2026-08-30': 2, '2026-09-01': 10, '2026-09-06': 5, '2026-09-07': -3 },
    { '2026-08-30': 1.5, '2026-09-01': 9, '2026-09-06': 4, '2026-09-07': -3.5 },
  )

  it('keeps one bucket per day', () => {
    expect(bucketize(entries, 'Daily')).toHaveLength(4)
  })

  it('sums Monday-to-Sunday weeks', () => {
    expect(bucketize(entries, 'Weekly')).toEqual([
      { key: '2026-08-24', pnl: 2, pnlNet: 1.5 }, // Sunday 30 Aug
      { key: '2026-08-31', pnl: 15, pnlNet: 13 }, // Tue 1 + Sun 6 Sep
      { key: '2026-09-07', pnl: -3, pnlNet: -3.5 },
    ])
  })

  it('sums calendar months', () => {
    expect(bucketize(entries, 'Monthly')).toEqual([
      { key: '2026-08', pnl: 2, pnlNet: 1.5 },
      { key: '2026-09', pnl: 12, pnlNet: 9.5 },
    ])
  })
})

describe('transfersInWindow', () => {
  it('keeps the days inside the dates that moved money, with their totals', () => {
    const t = transfersInWindow(
      { '2026-08-31': 50, '2026-09-10': -200, '2026-09-01': 500, '2026-09-05': 0, '2026-10-01': 100.25 },
      '2026-09-01',
      '2026-09-30',
    )
    expect(t.flows).toEqual([
      ['2026-09-01', 500],
      ['2026-09-10', -200],
    ])
    expect(t.deposits).toBe(500)
    expect(t.withdrawals).toBe(200)
    expect(t.net).toBe(300)
  })
})

describe('small cards', () => {
  it('recovery factor = closed profit over the drawdown; none without a drawdown', () => {
    expect(recoveryFactor(348.83, -91.6)).toBeCloseTo(3.808, 3)
    expect(recoveryFactor(100, 0)).toBeNull()
  })

  it('grown by trading = the balance now less everything put in', () => {
    const g = capitalGrowth(3361.23, 0, 3000)
    expect(g.putIn).toBe(3000)
    expect(g.grown).toBeCloseTo(361.23, 10)
    expect(capitalGrowth(1200, undefined, 1000)).toEqual({ putIn: 1000, grown: 200 })
  })

  it("splits money moved into deposits' and withdrawals' shares", () => {
    expect(flowSplit(750, 250)).toEqual({ totalMovement: 1000, depPct: 75, wdPct: 25 })
    expect(flowSplit(0, 0)).toEqual({ totalMovement: 0, depPct: 0, wdPct: 0 })
  })

  it('weekdays on the basis in view, with the best and worst', () => {
    const stat = (pnl: number, pnl_net: number, trades = 1): DayOfWeekStat => ({ pnl, pnl_net, trades })
    const week = { Mon: stat(10, 8), Tue: stat(12, -2), Wed: stat(-5, -6) } as Record<Weekday, DayOfWeekStat>
    const after = weekdayFigures(week, true)
    expect(after.days.map((d) => d.shown)).toEqual([8, -2, -6, 0, 0, 0, 0])
    expect(after.best.day).toBe('Mon')
    expect(after.worst.day).toBe('Wed')
    expect(weekdayFigures(week, false).best.day).toBe('Tue')
    expect(weekdayFigures({} as Record<Weekday, DayOfWeekStat>, true).hasData).toBe(false)
  })

  it('twelve months ending on the newest month, across a new year, empty months as zero', () => {
    const month = (m: string, pnl: number, pnl_net: number, fees: number): MonthlyStat => ({
      month: m, pnl, pnl_net, fees, trades: 2, win_rate: 50,
    })
    const { keys, months, yearFees } = twelveMonths(
      [month('2026-01', 100, 90, 10), month('2026-03', -20, -25, 5)],
      true,
      '2026-12',
    )
    expect(keys[0]).toBe('2025-04')
    expect(keys[11]).toBe('2026-03')
    expect(months[9]).toMatchObject({ key: '2026-01', label: 'Jan', shown: 90 })
    expect(months[10]).toMatchObject({ key: '2026-02', shown: 0, trades: 0 })
    expect(yearFees).toBe(15)
    expect(twelveMonths([], false, '2026-12').keys[11]).toBe('2026-12')
  })

  it("a month's exchange fees to the cent", () => {
    expect(monthFee(30, 27.987)).toBe(2.01)
    expect(monthFee(10, 10)).toBe(0)
  })

  it('one row per coin, whatever the venue spells it', () => {
    const row = (symbol: string, trades: number, gross: number, net: number, fees: number): SymbolStat => ({
      symbol, trades, realized_pnl: gross, realized_pnl_net: net, fees,
    })
    const merged = mergeByCoin([
      row('LTCUSDT', 10, 100.1, 90.05, 10.05),
      row('RENDERUSDT', 3, -5, -6, 1),
      row('LTC_USDT', 2, 0.2, 0.1, 0.1),
    ])
    // 100.1 + 0.2 = 100.3 to the cent (not 100.29999999999998).
    expect(merged).toEqual([
      row('LTCUSDT', 12, 100.3, 90.15, 10.15),
      row('RENDERUSDT', 3, -5, -6, 1),
    ])
    // Nothing to merge: the same rows, in the same order, not the same objects.
    const plain = [row('A', 1, 1, 1, 0)]
    expect(mergeByCoin(plain)).toEqual(plain)
    expect(mergeByCoin(plain)[0]).not.toBe(plain[0])
  })
})

describe('settledTrades — what a win rate is worked out over', () => {
  const q = (over: Partial<TradeQuality>) => ({ wins: 2, losses: 1, ...over }) as TradeQuality
  it('leaves out the closes still waiting for their result', () => {
    expect(settledTrades(q({ trades: 4, pending: 1 }))).toBe(3)
    expect(settledTrades(q({ trades: 1, wins: 0, losses: 0, pending: 1 }))).toBe(0)
  })
  it('reads an older API that does not say', () => {
    expect(settledTrades(q({ trades: 3 }))).toBe(3)
    expect(settledTrades(q({}))).toBe(3)
  })
})
