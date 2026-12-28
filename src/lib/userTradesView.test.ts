import { describe, expect, it } from 'vitest'
import { analyticsStrategyHref, exchangeInView } from './userScoreboard'
import { carriedStrategy, coinCounts, userTradesTotals } from './userTradesView'

const t = (symbol: string, realized_pnl: number | null, pct: number | null = null) => ({ symbol, realized_pnl, pct })

describe('coin list of a user\'s trades', () => {
  it('lists a coin once, counting every exchange', () => {
    expect(coinCounts([t('LTCUSDT', 1), t('LTC_USDT', 1), t('SOLUSDT', 1)])).toEqual([
      ['LTCUSDT', 2],
      ['SOLUSDT', 1],
    ])
  })
})

describe('profit boxes over the rows in view', () => {
  it('adds the listed trades and open positions', () => {
    expect(userTradesTotals([t('A', 5.004, 0.1), t('A', -2, -0.05)], [{ unrealized_pnl: 1.5 }])).toEqual({
      realized: 3, unrealized: 1.5, total: 4.5, pct: 0.05,
    })
  })

  it('has no % when no trade carries one, and never a zero for an unknown', () => {
    expect(userTradesTotals([t('A', 5)], []).pct).toBeNull()
    expect(userTradesTotals([], []).pct).toBeNull()
  })

  it('counts a close whose result is still pending as nothing', () => {
    expect(userTradesTotals([t('A', null), t('A', 2, 0.1)], []).realized).toBe(2)
  })
})

describe('a strategy picked in Trades, carried to Analytics', () => {
  it('goes along when Trades is left for Analytics', () => {
    expect(carriedStrategy(new URLSearchParams('strategy=Beta'), null)).toBe('Beta')
  })
  it('is carried once: a cleared filter does not come back', () => {
    expect(carriedStrategy(new URLSearchParams('strategy=Beta'), 'Beta')).toBeNull()
  })
  it('follows a new pick in Trades when Analytics still shows the last one', () => {
    expect(carriedStrategy(new URLSearchParams('strategy=Gamma&strats=Beta'), 'Beta')).toBe('Gamma')
  })
  it('never replaces a strategy already picked in Analytics', () => {
    expect(carriedStrategy(new URLSearchParams('strategy=Beta&strats=Alpha'), null)).toBeNull()
    expect(carriedStrategy(new URLSearchParams('strategy=all'), null)).toBeNull()
  })
})

describe('the exchange in view', () => {
  it('is the picked one wherever its switch is on screen', () => {
    expect(exchangeInView('mexc', 'overview', true)).toBe('mexc')
    expect(exchangeInView('mexc', 'billing', true)).toBe('mexc')
    expect(exchangeInView('mexc', 'analytics', false)).toBe('mexc')
  })
  it('is every exchange where nothing on screen says otherwise', () => {
    expect(exchangeInView('mexc', 'activity', true)).toBe('all')
    expect(exchangeInView('mexc', 'overview', false)).toBe('all')
  })
  it('reads an unknown name as every exchange', () => {
    expect(exchangeInView('kraken', 'overview', true)).toBe('all')
    expect(exchangeInView(null, 'overview', true)).toBe('all')
  })
})

describe('Open in Analytics', () => {
  const view = { exchange: 'all', from: '2026-11-29', to: '2026-12-28' } as const
  it('keeps the period, so Overview comes back on it', () => {
    expect(analyticsStrategyHref('u1', 'Beta', { ...view, period: '30d' })).toContain('period=30d')
    expect(analyticsStrategyHref('u1', 'Beta', { ...view, period: 'all' })).not.toContain('period')
  })
})
