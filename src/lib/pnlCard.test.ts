import { describe, expect, it } from 'vitest'
import { buildPnlCard, type PnlCardDay } from './pnlCard'

const day = (pct: number, pnl: number): PnlCardDay => ({
  total: pnl,
  pct,
  trades: [{ realized_pnl: pnl, closed_at: '2026-11-01 10:00:00' }],
})

describe('the shareable P&L card', () => {
  it("adds the days' % — the calendar's own figures — never compounds them", () => {
    const card = buildPnlCard(
      { '2026-11-02': day(10, 100), '2026-11-03': day(10, 55), '2026-11-04': day(-2, -12) },
      'month',
      new Date('2026-11-20T12:00:00Z'),
    )
    expect(card.returnPct).toBe(18) // 10 + 10 − 2 (compounding said 18.58)
    expect(card.curve).toEqual([0, 10, 20, 18])
    expect(card.bestDayPct).toBe(10)
  })
})
