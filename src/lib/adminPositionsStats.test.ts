import { describe, expect, it } from 'vitest'
import { computeAdminPositionMetrics } from './adminPositionsStats'
import type { AdminPastTrade } from '../types/admin'

const trade = (pnl: number, closedAt: string): AdminPastTrade =>
  ({
    id: Math.round(Math.random() * 1e6),
    account_id: 1,
    account_balance: 1000,
    realized_pnl: pnl,
    closed_at: closedAt,
  }) as unknown as AdminPastTrade

describe('Admin → Trading Positions counts wins like every other page', () => {
  it('does not count a close at exactly $0 as a win', () => {
    const m = computeAdminPositionMetrics(
      [],
      [trade(10, '2026-12-01 10:00:00'), trade(0, '2026-12-02 10:00:00'), trade(-4, '2026-12-03 10:00:00')],
    )
    expect(m.wins).toBe(1)
    expect(m.losses).toBe(1)
    expect(m.totalTrades).toBe(3)
    expect(m.winRate).toBeCloseTo(33.33, 1)
  })

  it('leaves a close still waiting for its result out of the win rate', () => {
    const waiting = { ...trade(0, '2026-12-04 10:00:00'), result_pending: true }
    const m = computeAdminPositionMetrics(
      [],
      [trade(10, '2026-12-01 10:00:00'), trade(-4, '2026-12-03 10:00:00'), waiting],
    )
    expect(m.totalTrades).toBe(3)
    expect(m.winRate).toBe(50)
    expect(m.expectancy).toBeCloseTo(3, 6) // half of 10, less half of 4
    // Nothing settled yet: no win rate, not 0%.
    expect(computeAdminPositionMetrics([], [waiting]).winRate).toBeNull()
    expect(computeAdminPositionMetrics([], [waiting]).expectancy).toBeNull()
  })
})
