import { describe, expect, it } from 'vitest'
import { computeStrategyStats, type StrategyTrade } from './strategyStats'
import { computeStrategyDetail, pastPositionsToStrategyTrades } from './strategyDetail'
import { venueLabel } from '../components/exchanges/meta'
import type { PastPosition } from '../types/dashboard'

function trade(p: Partial<StrategyTrade>): StrategyTrade {
  return { strategy: 'VWMA-Reversion', symbol: 'LTCUSDT', realized_pnl: 1, closed_at: '2026-11-10 12:00:00', ...p }
}

describe('strategy stats: exchanges', () => {
  it('lists the venues of the measured trades (the card no longer says Binance for all)', () => {
    const trades = [
      trade({ exchange: 'mexc', symbol: 'LTC_USDT' }),
      trade({ exchange: 'binance' }),
      trade({}), // an API older than the field: a Binance row
      trade({ exchange: 'bybit', symbol: 'SANTOSUSDT' }),
    ]
    expect(computeStrategyStats('VWMA-Reversion', trades, new Set()).exchanges.sort()).toEqual([
      'binance',
      'bybit',
      'mexc',
    ])
  })

  it('follows the excluded coins, like every other figure on the card', () => {
    const trades = [trade({ exchange: 'binance' }), trade({ exchange: 'bybit', symbol: 'SANTOSUSDT' })]
    const stats = computeStrategyStats('VWMA-Reversion', trades, new Set(['SANTOSUSDT']))
    expect(stats.exchanges).toEqual(['binance'])
    expect(computeStrategyStats('VWMA-Reversion', trades, new Set(['LTCUSDT', 'SANTOSUSDT'])).exchanges).toEqual([])
  })

  it("keeps each row's venue on the customer's strategy page (it said Binance for MEXC too)", () => {
    const rows = [
      { strategy: 'VWMA-Reversion', symbol: 'LTC_USDT', realized_pnl: 2, exchange_fee: '0.1', closed_at: '2026-11-10 12:00:00', exchange: 'mexc' },
      { strategy: 'VWMA-Reversion', symbol: 'LTCUSDT', realized_pnl: 1, exchange_fee: '0.1', closed_at: '2026-11-11 12:00:00', exchange: 'binance' },
    ] as unknown as PastPosition[]
    const detail = computeStrategyDetail('VWMA-Reversion', pastPositionsToStrategyTrades(rows), new Set())
    expect(venueLabel(detail.exchanges)).toBe('Binance, MEXC')
  })
})
