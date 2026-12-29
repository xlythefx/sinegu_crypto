import { describe, expect, it } from 'vitest'
import { afterFeeMetrics, filteredPositionStats } from './positionFilterStats'
import type { ClosedTrade } from '../components/positions/types'
import type { DashboardMetrics } from '../types/dashboard'

const trade = (pnl: number, fee: number | null, pnlPct: number | null = null): ClosedTrade => ({
  ticker: 'LTCUSDT',
  side: 'LONG',
  qty: 1,
  entryPrice: 100,
  exitPrice: 110,
  strategy: 'ABCD-v1',
  exchange: 'Binance',
  pnl,
  pnlPct,
  fee,
  feeSource: 'actual',
  positions: 1,
  closedAt: '2026-12-10 10:00:00',
  closedDay: '2026-12-10',
})

describe('Positions tiles are after fees, like the rows under them', () => {
  // Three closes. Two won on price; one of those lost once its fee was taken.
  const closed = [trade(30, 1), trade(-2.07, 2.25), trade(-10, 1)]

  it('counts a trade that lost to its fee as a loss', () => {
    const { metrics } = filteredPositionStats(closed, [])
    // After fees: 1 win, 2 losses — never the 2 wins the price alone shows.
    expect(metrics.win_rate).toBe(33.3)
    expect(metrics.profit_factor).toBe(2.49) // 30 / 12.07
    expect(metrics.expectancy).toBe(5.98) // 17.93 / 3
  })

  it('keeps the totals after fees and reports the fees apart', () => {
    const stats = filteredPositionStats(closed, [])
    expect(stats.realized).toBe(17.93)
    expect(stats.metrics.fees).toBe(4.25)
    expect(stats.metrics.gross_pnl).toBe(22.18)
  })

  it('measures the drawdown on the after-fee %', () => {
    const rows = [trade(10, 0, 1), trade(-30, 0, -3), trade(5, 0, 0.5)]
    rows[0].closedDay = '2026-12-01'
    rows[1].closedDay = '2026-12-02'
    rows[2].closedDay = '2026-12-03'
    // Listed newest first, as the API sends them.
    expect(filteredPositionStats([...rows].reverse(), []).metrics.max_drawdown).toBe(-3)
  })

  it('leaves a close still waiting for its result out of the ratios, but counts the trade', () => {
    const waiting = { ...trade(0, null), pending: true }
    const { metrics } = filteredPositionStats([trade(30, 1), trade(10, 1), waiting], [])
    expect(metrics.trades).toBe(3)
    expect(metrics.win_rate).toBe(100)
    expect(metrics.expectancy).toBe(20)
    expect(filteredPositionStats([waiting], []).metrics.win_rate).toBeNull()
  })

  it('has nothing to say about an empty view', () => {
    const { metrics } = filteredPositionStats([], [])
    expect(metrics.win_rate).toBeNull()
    expect(metrics.profit_factor).toBeNull()
    expect(metrics.expectancy).toBeNull()
  })
})

describe('the whole-account tiles read the after-fee twins', () => {
  const summary: DashboardMetrics = {
    net_pnl: 100,
    gross_pnl: 120,
    fees: 20,
    win_rate: 60,
    win_rate_net: 40,
    profit_factor: 2,
    profit_factor_net: 1.4,
    expectancy: 12,
    expectancy_net: 10,
    avg_rr: 1.5,
    avg_rr_net: 1.2,
    max_drawdown: -2,
    max_drawdown_net: -3,
    sharpe: 1.8,
    sharpe_net: 1.5,
    trades: 10,
  }

  it('puts each after-fee figure under the key the tiles read', () => {
    const m = afterFeeMetrics(summary)
    expect(m.win_rate).toBe(40)
    expect(m.profit_factor).toBe(1.4)
    expect(m.expectancy).toBe(10)
    expect(m.avg_rr).toBe(1.2)
    expect(m.max_drawdown).toBe(-3)
    expect(m.sharpe).toBe(1.5)
    expect(m.trades).toBe(10)
  })

  it('keeps a null twin (nothing to measure) rather than falling back to before fees', () => {
    expect(afterFeeMetrics({ ...summary, profit_factor_net: null }).profit_factor).toBeNull()
  })

  it('falls back to the plain figure on an API that sends no twin', () => {
    const old = { ...summary }
    delete old.win_rate_net
    expect(afterFeeMetrics(old).win_rate).toBe(60)
  })
})
