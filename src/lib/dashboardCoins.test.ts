import { describe, expect, it } from 'vitest'
import { coinKey, coinName, coinsLabel, coinsParam, parseCoins, serializeCoins, toggleCoin } from './dashboardCoins'

describe('dashboard coin filter', () => {
  it('reads LTC_USDT and LTCUSDT as one coin, like the API', () => {
    expect(coinKey('LTC_USDT')).toBe('LTCUSDT')
    expect(coinKey('ltcusdt')).toBe('LTCUSDT')
  })

  it('parses the URL value into distinct keys and writes it back', () => {
    expect(parseCoins(null)).toEqual([])
    expect(parseCoins('')).toEqual([])
    expect(parseCoins('LTCUSDT,ltc_usdt, RENDERUSDT,')).toEqual(['LTCUSDT', 'RENDERUSDT'])
    expect(serializeCoins([])).toBeNull()
    expect(serializeCoins(['LTCUSDT', 'RENDERUSDT'])).toBe('LTCUSDT,RENDERUSDT')
  })

  it('toggles a coin on and off', () => {
    expect(toggleCoin([], 'LTCUSDT')).toEqual(['LTCUSDT'])
    expect(toggleCoin(['LTCUSDT', 'RENDERUSDT'], 'LTCUSDT')).toEqual(['RENDERUSDT'])
  })

  it('names the coins in plain words', () => {
    expect(coinName('LTCUSDT')).toBe('LTC')
    expect(coinName('RENDER_USDT')).toBe('RENDER')
    expect(coinsLabel([])).toBe('Every coin')
    expect(coinsLabel(['LTCUSDT'])).toBe('LTC')
    expect(coinsLabel(['LTCUSDT', 'RENDERUSDT'])).toBe('LTC and RENDER')
    expect(coinsLabel(['LTCUSDT', 'RENDERUSDT', 'SANTOSUSDT'])).toBe('LTC, RENDER and SANTOS')
    expect(coinsLabel(['A', 'B', 'C', 'D'])).toBe('4 coins')
  })

  it('builds the query part only when coins are picked', () => {
    expect(coinsParam(undefined)).toBe('')
    expect(coinsParam([])).toBe('')
    expect(coinsParam(['LTCUSDT', 'RENDERUSDT'])).toBe('coins=LTCUSDT%2CRENDERUSDT')
  })
})
