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
})
