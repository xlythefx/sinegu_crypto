import { describe, expect, it } from 'vitest'
import { distinctSeriesColors } from './chart'

describe('distinctSeriesColors', () => {
  it('keeps a known coin its own colour, whatever the venue spells it', () => {
    expect(distinctSeriesColors(['BTC_USDT', 'ETHUSDT'])).toEqual(['#f7931a', '#627eea'])
  })

  it('never gives an unknown coin a colour another coin in the chart already has', () => {
    // The plain palette's second colour is ETH's blue: LTC must skip it.
    const colors = distinctSeriesColors(['LTCUSDT', 'RENDERUSDT', 'ETHUSDT'])
    expect(colors[2]).toBe('#627eea')
    expect(new Set(colors).size).toBe(3)
  })

  it('stays distinct past the palette', () => {
    const ids = Array.from({ length: 14 }, (_, i) => `COIN${i}USDT`)
    expect(new Set(distinctSeriesColors(ids)).size).toBe(14)
  })
})
