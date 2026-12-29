import { describe, expect, it } from 'vitest'
import {
  atMs,
  changeLabel,
  closedBetween,
  coinCount,
  rankCoins,
  whatIfExample,
  dailyCurve,
  fmtSize,
  periodIndexOf,
  sizeChoices,
  sizeFactor,
  summarize,
} from './strategySizing'
import type { SizingCoin, SizingPeriod, SizingTrade } from '../types/strategySizing'

function trade(over: Partial<SizingTrade>): SizingTrade {
  return {
    id: 1,
    closed_at: '2026-10-04 12:00:00',
    opened_at: null,
    strategy: 'VWMA-Reversion',
    side: 'SHORT',
    uni_id: 'm',
    owner_name: 'Master',
    owner_role: 'master',
    increments: 1,
    pnl: 10,
    pnl_gross: 11,
    share: 0.1,
    share_gross: 0.11,
    base_size: 60,
    size_used: 60,
    size_source: 'entries',
    ...over,
  }
}

const periods: SizingPeriod[] = [
  { from: '2026-10-04 09:00:00', to: '2026-10-12 07:45:00', base_size: 60, max_size: 180 },
  { from: '2026-10-12 07:45:00', to: '2026-10-20 09:00:00', base_size: 120, max_size: 360 },
  { from: '2026-10-20 09:00:00', to: null, base_size: 60, max_size: 180 },
]

describe('strategySizing', () => {
  it('reads stored UTC timestamps as UTC', () => {
    expect(atMs('2026-10-12 07:45:00')).toBe(Date.UTC(2026, 9, 12, 7, 45))
  })

  it('files a close under the size it was OPENED at', () => {
    // Opened at 120, closed after the size went back to 60.
    const t = trade({ opened_at: '2026-10-19 10:00:00', closed_at: '2026-10-21 10:00:00' })
    expect(periodIndexOf(t, periods)).toBe(1)
    // No entry on record: the period it closed in.
    expect(periodIndexOf(trade({ closed_at: '2026-10-21 10:00:00' }), periods)).toBe(2)
    expect(periodIndexOf(trade({ closed_at: '2026-10-01 10:00:00' }), periods)).toBe(0)
  })

  it('scales a close by the size picked over the size its entries used', () => {
    expect(sizeFactor(trade({ size_used: 120 }), 60)).toBe(0.5)
    // A loss step at 40 on a base of 60: "always 60" is 1.5× it.
    expect(sizeFactor(trade({ size_used: 40 }), 60)).toBe(1.5)
    expect(sizeFactor(trade({ size_used: null, base_size: 30 }), 60)).toBe(2)
    expect(sizeFactor(trade({}), null)).toBe(1)
  })

  it('leaves a close still waiting for its result out of the win rate', () => {
    const s = summarize([trade({ pnl: 10 }), trade({ pnl: -4 }), trade({ pnl: null, share: null })])
    expect(s.trades).toBe(3)
    expect(s.winRate).toBe(50)
    expect(summarize([trade({ pnl: null, share: null })]).winRate).toBeNull()
  })

  it('adds days rounded to 2 dp, like every other screen', () => {
    const s = summarize([
      trade({ share: 0.004, pnl: 1 }),
      trade({ share: 0.004, pnl: 1 }), // same day: 0.008 → 0.01
      trade({ closed_at: '2026-10-05 10:00:00', share: -1.98, pnl: -200, size_used: 120 }),
      trade({ closed_at: '2026-10-06 10:00:00', share: null, pnl: 5 }),
    ], 60)
    expect(s.pct).toBe(-1.97)
    expect(s.trades).toBe(4)
    expect(s.wins).toBe(3)
    expect(s.winRate).toBe(75)
    expect(s.unmeasured).toBe(1)
    expect(s.pnl).toBe(-193)
    // At 60 the 120 trade is halved: 0.01 − 0.99.
    expect(s.whatIfPct).toBe(-0.98)
    expect(s.whatIfPnl).toBe(-93)
  })

  it('draws a running total per day that ends on the summary', () => {
    const trades = [
      trade({ share: 1, pnl: 100 }),
      trade({ closed_at: '2026-10-13 07:30:00', share: -1.9802, pnl: -200, size_used: 120 }),
      trade({ closed_at: '2026-10-21 10:00:00', share: 0.5051, pnl: 50 }),
    ]
    const curve = dailyCurve(trades, 60)
    expect(curve.map((p) => p.pct)).toEqual([1, -0.98, -0.47])
    expect(curve.map((p) => p.whatIfPct)).toEqual([1, 0.01, 0.52])
    expect(curve[curve.length - 1].pct).toBe(summarize(trades).pct)
    expect(curve[1].pnl).toBe(-100)
  })

  it('filters by UTC close day and labels sizes', () => {
    const list = [trade({}), trade({ closed_at: '2026-10-21 23:59:59' })]
    expect(closedBetween(list, '2026-10-05', '2026-10-21')).toHaveLength(1)
    expect(closedBetween(list, '', '')).toHaveLength(2)
    expect(fmtSize(0.1 + 0.2)).toBe('0.3')
    expect(changeLabel({ at: '', base_from: 60, base_to: 120, max_from: 180, max_to: 360, source: 'history', by: null })).toBe('60 → 120')
    expect(changeLabel({ at: '', base_from: 60, base_to: 60, max_from: 180, max_to: 240, source: 'history', by: null })).toBe('max 180 → 240')
    expect(sizeChoices(periods, 75)).toEqual([60, 75, 120])
  })
})

function coin(over: Partial<SizingCoin>): SizingCoin {
  return {
    exchange: 'binance',
    ticker: 'RENDERUSDT',
    base_size: 60,
    max_size: 180,
    enabled: true,
    asset_image: null,
    feeds: null,
    trades: 0,
    master_trades: 0,
    last_closed_at: null,
    master_last_closed_at: null,
    ...over,
  }
}

describe('rankCoins', () => {
  const coins = [
    coin({ ticker: 'RENDERUSDT', trades: 286, master_trades: 47 }),
    coin({ ticker: 'LTCUSDT', trades: 373, master_trades: 90 }),
    coin({ ticker: 'QNTUSDT', trades: 33, master_trades: 0 }),
    coin({ ticker: 'ETHUSDT' }),
    coin({ exchange: 'mexc', ticker: 'LTC_USDT', trades: 4, master_trades: 4 }),
    coin({ exchange: 'bybit', ticker: 'RENDERUSDT' }),
  ]

  it('counts the view on screen: the master or everyone', () => {
    expect(coinCount(coins[0], 'master')).toBe(47)
    expect(coinCount(coins[0], 'all')).toBe(286)
  })

  it('groups by exchange in the usual order, most closes first, none-yet apart', () => {
    const g = rankCoins(coins, 'master')
    expect(g.map((x) => x.exchange)).toEqual(['binance', 'bybit', 'mexc'])
    expect(g[0].active.map((c) => c.ticker)).toEqual(['LTCUSDT', 'RENDERUSDT'])
    // QNT has everyone's closes but none of the master's.
    expect(g[0].quiet.map((c) => c.ticker)).toEqual(['ETHUSDT', 'QNTUSDT'])
    expect(rankCoins(coins, 'all')[0].active.map((c) => c.ticker)).toEqual(['LTCUSDT', 'RENDERUSDT', 'QNTUSDT'])
  })

  it('matches any part of the ticker, however it is typed', () => {
    const g = rankCoins(coins, 'master', 'ltc/usdt')
    expect(g.map((x) => [x.exchange, x.active.map((c) => c.ticker)])).toEqual([
      ['binance', ['LTCUSDT']],
      ['mexc', ['LTC_USDT']],
    ])
    expect(rankCoins(coins, 'master', 'rend', 'bybit')[0].quiet[0].exchange).toBe('bybit')
    expect(rankCoins(coins, 'master', 'doge')).toEqual([])
  })
})

describe('whatIfExample', () => {
  it('picks the close the size moves most, from the size it was opened at', () => {
    const trades = [
      trade({ id: 1, share: 0.5, size_used: 60 }),
      trade({ id: 2, share: -2.5855, size_used: 120, base_size: 120 }),
      trade({ id: 3, share: 0.2468, size_used: 40 }),
    ]
    const ex = whatIfExample(trades, 60)!
    expect(ex.trade.id).toBe(2)
    expect(ex.used).toBe(120)
    expect(ex.whatIf).toBeCloseTo(-1.29275, 5)
  })

  it('has nothing to show when every close was opened at that size', () => {
    expect(whatIfExample([trade({ size_used: 60 })], 60)).toBeNull()
    expect(whatIfExample([trade({})], null)).toBeNull()
  })
})
