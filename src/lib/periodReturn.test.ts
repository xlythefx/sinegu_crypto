import { describe, expect, it } from 'vitest'
import { periodReturnOfDays } from './periodReturn'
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

describe('Total Return: each day on the balance it started with, added up', () => {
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

  it('measures the selected trades on the same daily balances when a chip is on', () => {
    const r = periodReturnOfDays({ '2026-11-19': 85 }, { '2026-11-19': 85 }, returns, capital, true)
    expect(r.added).toBe(0.5) // 85 / 17,000, not the saved day's 1.00%
  })

  it('reads nothing as zero rather than inventing a figure', () => {
    const r = periodReturnOfDays({}, {}, returns, capital, false)
    expect(r.added).toBeNull()
  })
})
