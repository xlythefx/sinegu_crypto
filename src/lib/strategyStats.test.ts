import { describe, expect, it } from 'vitest'
import {
  calendarOpenMonth,
  coinsLeftOut,
  computeStrategyDetail as computeAdminDetail,
  computeStrategyStats,
  groupTradesByStrategy,
  strategyCardStats,
  utcDay,
  type StrategyTrade,
} from './strategyStats'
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

  it('lists a coin once whatever the venue spells it, and excluding it drops both', () => {
    const trades = [
      trade({ exchange: 'binance', symbol: 'LTCUSDT' }),
      trade({ exchange: 'mexc', symbol: 'LTC_USDT' }),
      trade({ exchange: 'binance', symbol: 'SANTOSUSDT' }),
    ]
    expect(computeStrategyStats('VWMA-Reversion', trades, new Set()).tickers).toEqual(['LTCUSDT', 'SANTOSUSDT'])
    const stats = computeStrategyStats('VWMA-Reversion', trades, new Set(['LTCUSDT']))
    expect(stats.totalTrades).toBe(1)
    expect(stats.exchanges).toEqual(['binance'])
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

describe('admin strategy heatmap: UTC days', () => {
  it('files a close under its UTC day whatever the reader zone (03:00 UTC went to the day before in Manila)', () => {
    expect(utcDay('2026-12-01 03:00:00')).toBe('2026-12-01')
    expect(utcDay('2026-12-01 23:59:59')).toBe('2026-12-01')
    expect(utcDay('2026-12-01T03:00:00Z')).toBe('2026-12-01')
    expect(utcDay('2026-12-01T03:00:00+08:00')).toBe('2026-11-30')
    expect(utcDay('not a date')).toBe('')
  })

  it("keys the cell and the clicked day's trades by the same day", () => {
    const detail = computeAdminDetail('VWMA-Reversion', [
      trade({ closed_at: '2026-12-01 03:00:00', realized_pnl: 2, exchange_fee: 0.5, side: 'LONG', owner_name: 'Master', owner_role: 'master' }),
      trade({ closed_at: '2026-12-01 23:30:00', realized_pnl: -1, side: 'SHORT', exchange: 'mexc', symbol: 'LTC_USDT', position_amt: '-2.5' }),
      trade({ closed_at: '2026-12-02 00:10:00', realized_pnl: 4 }),
    ])
    expect(detail.daily).toEqual({ '2026-12-01': 1, '2026-12-02': 4 })
    const dec1 = detail.trades.filter((t) => t.day === '2026-12-01')
    expect(dec1).toHaveLength(2)
    expect(dec1.reduce((s, t) => s + t.pnl, 0)).toBe(detail.daily['2026-12-01'])
    expect(dec1[0]).toMatchObject({ side: 'LONG', exchange: 'binance', fee: 0.5, pnlGross: 2.5, owner: 'Master', ownerRole: 'master', size: null })
    // The size arrives unsigned from the API; a signed or string one still reads as a size.
    expect(dec1[1]).toMatchObject({ side: 'SHORT', exchange: 'mexc', fee: null, symbol: 'LTCUSDT', size: 2.5 })
  })

  it('opens on the month of the latest close, not on today (a "Last month" page opened on an empty month)', () => {
    const now = new Date(2026, 11, 7) // 7 Dec 2026
    const nov = calendarOpenMonth({ '2026-11-30': 3, '2026-11-02': -1, '2026-10-15': 2 }, now)
    expect([nov.getFullYear(), nov.getMonth(), nov.getDate()]).toEqual([2026, 10, 1])
    const dec = calendarOpenMonth({ '2026-11-30': 3, '2026-12-01': 0 }, now)
    expect([dec.getFullYear(), dec.getMonth()]).toEqual([2026, 11])
    // No closes: today's month, as before.
    const empty = calendarOpenMonth({}, now)
    expect([empty.getFullYear(), empty.getMonth(), empty.getDate()]).toEqual([2026, 11, 1])
  })
})

describe('a flat or unsettled close is not a win (2026-12-19 audit)', () => {
  // Three closes: one up, one down, one at exactly $0. The API's own rule
  // (UserStatsService::tradeRatios) counts a win only above zero, so the
  // strategy card must not read 66.7% beside an Analytics tile of 33.3%.
  const trades = [
    trade({ realized_pnl: 10, closed_at: '2026-11-10 12:00:00' }),
    trade({ realized_pnl: 0, closed_at: '2026-11-11 12:00:00' }),
    trade({ realized_pnl: -4, closed_at: '2026-11-12 12:00:00' }),
  ]

  it('counts wins above zero and losses below it', () => {
    const stats = computeStrategyStats('VWMA-Reversion', trades, new Set())
    expect(stats.wins).toBe(1)
    expect(stats.losses).toBe(1)
    expect(stats.totalTrades).toBe(3)
    expect(stats.winrate).toBeCloseTo(33.33, 1)
    expect(stats.profitFactor).toBe(2.5)
  })

  it('reads the same on the trader strategy page', () => {
    const detail = computeStrategyDetail('VWMA-Reversion', trades, new Set())
    expect(detail.wins).toBe(1)
    expect(detail.losses).toBe(1)
    expect(detail.winrate).toBeCloseTo(33.33, 1)
  })

  it('reads the same on the admin strategy page', () => {
    const detail = computeAdminDetail('VWMA-Reversion', trades)
    expect(detail.wins).toBe(1)
    expect(detail.losses).toBe(1)
  })

  it('does not call an all-loss strategy\'s best trade $0', () => {
    const losers = [
      trade({ realized_pnl: -3, closed_at: '2026-11-10 12:00:00' }),
      trade({ realized_pnl: -8, closed_at: '2026-11-11 12:00:00' }),
    ]
    const detail = computeStrategyDetail('VWMA-Reversion', losers, new Set())
    expect(detail.bestTrade).toBe(-3)
    expect(detail.worstTrade).toBe(-8)
  })
})

describe('strategy cards: pick the coins to show (Dima, 2026-12-28)', () => {
  // A leads on the strength of LTC; with SANTOS alone it earns less than B.
  const grouped = groupTradesByStrategy([
    trade({ strategy: 'A', symbol: 'LTCUSDT', realized_pnl: 100 }),
    trade({ strategy: 'A', symbol: 'LTC_USDT', exchange: 'mexc', realized_pnl: 10 }),
    trade({ strategy: 'A', symbol: 'SANTOSUSDT', realized_pnl: 5 }),
    trade({ strategy: 'B', symbol: 'AAVEUSDT', realized_pnl: 50 }),
  ])
  const card = (picked: Record<string, string[]>, key = 'A') =>
    strategyCardStats(grouped, picked).find((s) => s.key === key)!

  it('counts every coin while nothing is picked', () => {
    expect(card({}).totalPnl).toBe(115)
    expect(card({ A: [] }).totalPnl).toBe(115)
  })

  it('measures only the picked coin, on every exchange, and keeps every chip', () => {
    const stats = card({ A: ['LTCUSDT'] })
    expect(stats.totalTrades).toBe(2)
    expect(stats.totalPnl).toBe(110)
    expect(stats.tickers).toEqual(['LTCUSDT', 'SANTOSUSDT'])
    expect(card({ A: ['LTCUSDT', 'SANTOSUSDT'] }).totalPnl).toBe(115)
  })

  it("leaves the other strategies' cards alone", () => {
    expect(card({ A: ['SANTOSUSDT'] }, 'B').totalPnl).toBe(50)
  })

  it('keeps every card in its place when a coin is picked (the clicked card jumped away)', () => {
    expect(strategyCardStats(grouped, {}).map((s) => s.key)).toEqual(['A', 'B'])
    expect(strategyCardStats(grouped, { A: ['SANTOSUSDT'] }).map((s) => s.key)).toEqual(['A', 'B'])
  })

  it('ignores a pick the filter bar has since taken out of view, so a card is never emptied', () => {
    expect(card({ A: ['BTCUSDT'] }).totalPnl).toBe(115)
  })
})

describe("the customer's strategy page: a coin click shows only that coin (2026-12-28)", () => {
  const rows = [
    { strategy: 'A', symbol: 'LTCUSDT', realized_pnl: 100 },
    { strategy: 'A', symbol: 'LTC_USDT', exchange: 'mexc' as const, realized_pnl: 10 },
    { strategy: 'A', symbol: 'SANTOSUSDT', realized_pnl: 5 },
  ].map((r) => trade(r))
  const coins = ['LTCUSDT', 'SANTOSUSDT']
  const detail = (...picked: string[]) =>
    computeStrategyDetail('A', rows, coinsLeftOut(coins, new Set(picked)))

  it('counts every coin while nothing is picked', () => {
    expect(detail().totalPnl).toBe(115)
  })

  it('measures only the picked coin, on every exchange, and keeps every chip', () => {
    expect(detail('LTCUSDT').totalPnl).toBe(110)
    expect(detail('LTCUSDT').byAsset.map((a) => a.ticker)).toEqual(['LTCUSDT'])
    expect(detail('LTCUSDT').tickers).toEqual(coins)
    expect(detail('LTCUSDT', 'SANTOSUSDT').totalPnl).toBe(115)
  })

  it('ignores a pick the dates or the exchange took out of view, so the page is never emptied', () => {
    expect(detail('BTCUSDT').totalPnl).toBe(115)
  })
})

describe('a close still waiting for its result (2026-12-29)', () => {
  const row = (id: number, realized_pnl: string | null, symbol = 'LTCUSDT') =>
    ({ id, strategy: 'A', symbol, realized_pnl, exchange_fee: null, closed_at: `2026-12-0${id} 10:00:00`, exchange: 'binance' }) as unknown as PastPosition
  const trades = pastPositionsToStrategyTrades([row(1, '10'), row(2, '4'), row(3, null), row(4, '6')])

  it('is listed as a trade but moves no ratio', () => {
    const s = computeStrategyStats('A', trades, new Set())
    expect(s.totalTrades).toBe(4)
    expect([s.wins, s.losses]).toEqual([3, 0])
    expect(s.winrate).toBe(100)
    expect(s.totalPnl).toBe(20)
    // The same Sharpe as without it.
    expect(s.sharpe).toBe(computeStrategyStats('A', trades.filter((t) => t.realized_pnl !== null), new Set()).sharpe)
    // ...and no flat step on the curve.
    expect(s.equitySeries).toHaveLength(3)
  })

  it('is not the worst trade, does not end a winning run, and leaves the coin’s win rate alone', () => {
    const d = computeStrategyDetail('A', trades, new Set())
    expect(d.worstTrade).toBe(4)
    expect(d.maxWinStreak).toBe(3)
    expect(d.expectancy).toBeCloseTo(20 / 3)
    expect(d.byAsset[0]).toMatchObject({ trades: 4, winrate: 100 })
  })

  it('reads the same on the admin’s strategy page as on its card', () => {
    const card = computeStrategyStats('A', trades, new Set())
    const page = computeAdminDetail('A', trades)
    expect([page.totalTrades, page.winrate, page.sharpe]).toEqual([card.totalTrades, card.winrate, card.sharpe])
    expect([page.worstTrade, page.maxWinStreak]).toEqual([4, 3])
    expect(page.byAsset[0]).toMatchObject({ trades: 4, winrate: 100 })
    expect(page.trades).toHaveLength(4) // still listed on its day
  })

  it('reads 0, never NaN, when it is the only trade', () => {
    const d = computeStrategyDetail('A', pastPositionsToStrategyTrades([row(1, null)]), new Set())
    expect([d.totalTrades, d.winrate, d.sharpe, d.expectancy, d.bestTrade, d.byAsset[0].winrate]).toEqual([1, 0, 0, 0, 0, 0])
    // So the page can say "no result yet" instead of a green +$0.00.
    expect(d.byAsset[0].settled).toBe(0)
  })
})
