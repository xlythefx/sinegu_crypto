import { describe, expect, it } from 'vitest'
import { recordCoins, recordScopeNote, statCards, trailingReturnPct } from './trackRecord'
import type { TrackRecordPoint } from '../types/publicStats'

const point = (date: string, symbols: string[]): TrackRecordPoint => ({
  date,
  pct: 0,
  cumulative: 0,
  trades: symbols.length,
  assets: symbols.map((symbol) => ({ symbol, pct: 0, trades: 1 })),
})

describe('recordCoins', () => {
  it('names each coin once, whatever the venue spelling, A to Z', () => {
    const series = [point('2026-11-01', ['SANTOSUSDT', 'LTCUSDT']), point('2026-11-02', ['LTC_USDT', 'RENDERUSDT'])]
    expect(recordCoins(series)).toEqual(['LTC', 'RENDER', 'SANTOS'])
  })
})

describe('recordScopeNote', () => {
  const series = [point('2026-11-01', ['LTCUSDT', 'RENDERUSDT', 'SANTOSUSDT'])]

  // The page publishes a higher figure when retired coins are excluded, so
  // it must say they are left out whenever any are.
  it('says retired coins are left out whenever any are excluded', () => {
    expect(recordScopeNote(series, ['BTCUSDT', 'ALGOUSDT'])).toBe(
      'Covers LTC, RENDER and SANTOS. Coins we no longer trade are left out.',
    )
  })

  it('only names the coins when nothing is excluded', () => {
    expect(recordScopeNote(series, [])).toBe('Covers LTC, RENDER and SANTOS.')
  })

  it('says nothing when there are no trades to describe', () => {
    expect(recordScopeNote([], ['BTCUSDT'])).toBeNull()
  })
})

describe('one return % everywhere (2026-12-01)', () => {
  const days: TrackRecordPoint[] = [
    { date: '2026-11-28', pct: 10, cumulative: 10, trades: 1 },
    { date: '2026-11-29', pct: 10, cumulative: 20, trades: 1 },
    { date: '2026-11-30', pct: -2, cumulative: 18, trades: 1 },
  ]

  it('adds the days for a trailing window, never compounds them', () => {
    // 10 + 10 − 2 = 18 (compounding would say 18.58).
    expect(trailingReturnPct(days, 30)).toBe(18)
    expect(trailingReturnPct(days, 1)).toBe(-2)
  })

  it('leads with Total Return, the days added', () => {
    const [first] = statCards({
      total_pnl_pct: 18, win_rate: 66.7, trades: 3, avg_daily_pct: 6, avg_win_pct: 10, avg_loss_pct: -2,
      trading_days: 3, winning_days: 2, losing_days: 1, first_trade_at: '2026-11-28', last_trade_at: '2026-11-30',
    })
    expect(first.label).toBe('Total Return')
    expect(first.value).toContain('18.00%')
  })
})
