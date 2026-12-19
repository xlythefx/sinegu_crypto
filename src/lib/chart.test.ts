import { describe, expect, it } from 'vitest'
import { coinColorMap, distinctSeriesColors } from './chart'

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

describe('coinColorMap: one colour per coin, the same on every card', () => {
  it('gives a coin the same colour whatever order the card lists it in', () => {
    // The chart sorts by profit, the panel by name: indexed colours made the
    // same coin gold on one and blue on the other.
    const byProfit = coinColorMap(['RENDERUSDT', 'SANTOSUSDT', 'LTCUSDT'])
    const byName = coinColorMap(['LTCUSDT', 'RENDERUSDT', 'SANTOSUSDT'])
    expect(byProfit).toEqual(byName)
  })

  it('treats a coin spelled two ways as one', () => {
    const map = coinColorMap(['LTC_USDT', 'LTCUSDT', 'ETHUSDT'])
    expect(Object.keys(map).sort()).toEqual(['ETHUSDT', 'LTCUSDT'])
    expect(map.ETHUSDT).toBe('#627eea')
  })

  it('never repeats a colour, even past the palette', () => {
    const ids = Array.from({ length: 9 }, (_, i) => `COIN${i}USDT`).concat(['ETHUSDT', 'XRPUSDT', 'BNBUSDT'])
    const map = coinColorMap(ids)
    expect(new Set(Object.values(map)).size).toBe(12)
  })
})
