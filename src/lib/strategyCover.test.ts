import { describe, expect, it } from 'vitest'
import { coverScene, dailyFromTrades, prettyStrategyName } from './strategyCover'

describe('strategy cover', () => {
  it('reads a strategy key as words', () => {
    expect(prettyStrategyName('VWMA-Reversion')).toBe('VWMA Reversion')
    expect(prettyStrategyName('ABCD-v1')).toBe('ABCD v1')
    expect(prettyStrategyName('VWMA Reversion - QuantLab (Submaster)')).toBe('VWMA Reversion - QuantLab (Submaster)')
  })

  it('draws one candle per trading day, green up and red down, the same every time', () => {
    const daily = { '2026-11-01': 10, '2026-11-02': -4, '2026-11-03': 6, '2026-11-04': -2, '2026-11-05': 3 }
    const a = coverScene('VWMA-Reversion', daily)
    const b = coverScene('VWMA-Reversion', daily)
    expect(a).toEqual(b)
    expect(a.fromData).toBe(true)
    expect(a.candles).toBe(5)
    // Bodies are the 3-pixel-wide rects; their colours follow each day's sign.
    const bodies = a.rects.filter((r) => r.w === 3 && (r.fill === '#2fd67a' || r.fill === '#ff5a5a'))
    expect(bodies.map((r) => r.fill)).toEqual(['#2fd67a', '#ff5a5a', '#2fd67a', '#ff5a5a', '#2fd67a'])
  })

  it('keeps only the newest days, and falls back to a decorative walk with few days', () => {
    const many = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`2026-10-${String(i + 1).padStart(2, '0')}`, 1]))
    expect(coverScene('x', many, 26).candles).toBe(26)
    const few = coverScene('x', { '2026-11-01': 5 })
    expect(few.fromData).toBe(false)
    expect(few.candles).toBe(20)
  })

  it('sums each UTC day after fees', () => {
    const daily = dailyFromTrades([
      { strategy: 's', symbol: 'LTCUSDT', realized_pnl: 5, closed_at: '2026-11-20 09:15:00' },
      { strategy: 's', symbol: 'LTCUSDT', realized_pnl: '-2', closed_at: '2026-11-20 23:59:00' },
      { strategy: 's', symbol: 'LTCUSDT', realized_pnl: 1, closed_at: '2026-11-21 00:01:00' },
    ])
    expect(daily).toEqual({ '2026-11-20': 3, '2026-11-21': 1 })
  })
})
