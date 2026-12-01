import { describe, expect, it } from 'vitest'
import { maxDrawdownOfPcts, periodReturnOfDays } from './periodReturn'
import type { DailyReturn } from '../types/analytics'

const saved = (start: number, pnl: number, pnlGross: number): DailyReturn =>
  ({
    start_balance: start,
    pnl,
    pnl_gross: pnlGross,
    pct: Math.round((pnl / start) * 10000) / 100,
    pct_gross: Math.round((pnlGross / start) * 10000) / 100,
    trades: 1,
  }) as DailyReturn

describe("Total Return: the API's daily % added", () => {
  // The master's November in miniature: +$170 on $17,000, then $8,000 is
  // withdrawn after that day's trades, then +$90 on the $9,170 left.
  const dailyPnlNet = { '2026-11-19': 170, '2026-11-21': 90 }
  const dailyPnl = { '2026-11-19': 200, '2026-11-21': 100 }
  const returns = {
    '2026-11-19': saved(17000, 170, 200),
    '2026-11-21': saved(9170, 90, 100),
  }
  const capital = { '2026-11-19': 17000, '2026-11-20': 17170, '2026-11-21': 9170 }

  it('is not inflated by a withdrawal', () => {
    const r = periodReturnOfDays(dailyPnl, dailyPnlNet, returns, capital, false)
    expect(r.added).toBe(1.98) // 1.00 + 0.98, after fees
    expect(r.addedGross).toBe(2.27) // 1.18 + 1.09, before fees
    // The old card: $260 over what was left "committed" after the withdrawal
    // (say $9,170 − $260 = $8,910) read 2.92% for a month that grew ~2%.
  })

  it('never works a % out itself: a chip with no API figure is unmeasured', () => {
    // One computation (2026-12-01): only the API divides. With a chip on and
    // no per-day figure from it, the day is counted as unmeasured, never 0%.
    const r = periodReturnOfDays({ '2026-11-19': 85 }, { '2026-11-19': 85 }, returns, capital, true)
    expect(r.added).toBeNull()
    expect(r.unmeasured).toBe(1)
  })

  it("uses the API's per-trade figure for the selected trades when it sends one", () => {
    // 85 closed on 17,000 it was sized on, after a withdrawal left 9,170: the
    // API says 0.5%.
    const view = { '2026-11-21': { pct: 0.5, pct_gross: 0.6 } }
    const r = periodReturnOfDays({ '2026-11-21': 100 }, { '2026-11-21': 85 }, returns, capital, true, view)
    expect(r.added).toBe(0.5)
    expect(r.addedGross).toBe(0.6)
  })

  it('reads nothing as zero rather than inventing a figure', () => {
    const r = periodReturnOfDays({}, {}, returns, capital, false)
    expect(r.added).toBeNull()
  })
})

describe('max drawdown on the added days (mirror of ReturnCalculator::maxDrawdown)', () => {
  it('is the deepest fall of the running sum from its high', () => {
    expect(maxDrawdownOfPcts([3, -1, -2, 5])).toBe(3) // 3, 2, 0, 5
    expect(maxDrawdownOfPcts([0.25, -1.07])).toBe(1.07)
    expect(maxDrawdownOfPcts([-1, -0.5])).toBe(1.5) // from the starting 0
  })

  it('is 0 when it never fell, and skips unmeasured days', () => {
    expect(maxDrawdownOfPcts([1, 2])).toBe(0)
    expect(maxDrawdownOfPcts([1, null, -2, 1])).toBe(2)
  })
})
