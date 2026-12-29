import { describe, expect, it } from 'vitest'
import { OPEN_SCOPE, positionInScope, scopeKey, strategyKey, strategyPageQuery, tradeInScope, type TradeScope } from './tradeScope'
import type { AdminOpenPosition, AdminPastTrade } from '../types/admin'

function trade(patch: Partial<AdminPastTrade> = {}): AdminPastTrade {
  return {
    id: 1,
    exchange: 'binance',
    account_id: 21,
    account_name: 'Main',
    account_balance: 1000,
    symbol: 'LTCUSDT',
    price: 100,
    realized_pnl: 5,
    exchange_fee: 0.1,
    fee_source: 'actual',
    position_side: 'LONG',
    side: 'SELL',
    strategy: 'VWMA-Reversion',
    closed_at: '2026-11-20 23:59:30',
    position_amt: 1,
    broker: 'Binance',
    ...patch,
  } as AdminPastTrade
}

function position(patch: Partial<AdminOpenPosition> = {}): AdminOpenPosition {
  return {
    id: 1,
    exchange: 'binance',
    account_id: 21,
    account_name: 'Main',
    account_balance: 1000,
    symbol: 'LTCUSDT',
    position_side: 'LONG',
    position_amt: 1,
    price: 100,
    entry_price: 99,
    unrealized_pnl: 1,
    broker: 'Binance',
    ...patch,
  }
}

const scope = (patch: Partial<TradeScope>): TradeScope => ({ ...OPEN_SCOPE, ...patch })

describe('trade scope (the Analytics filters, client-side)', () => {
  it('passes everything with no filter', () => {
    expect(tradeInScope(trade(), OPEN_SCOPE)).toBe(true)
    expect(positionInScope(position(), OPEN_SCOPE)).toBe(true)
  })

  it('reads the close DAY off the UTC string, both ends inclusive', () => {
    expect(tradeInScope(trade(), scope({ from: '2026-11-20', to: '2026-11-20' }))).toBe(true)
    expect(tradeInScope(trade(), scope({ from: '2026-11-21' }))).toBe(false)
    expect(tradeInScope(trade(), scope({ to: '2026-11-19' }))).toBe(false)
  })

  it('narrows by exchange, an unstamped row counting as Binance', () => {
    expect(tradeInScope(trade({ exchange: 'mexc' }), scope({ exchange: 'binance' }))).toBe(false)
    expect(tradeInScope(trade({ exchange: undefined }), scope({ exchange: 'binance' }))).toBe(true)
  })

  it('includes or excludes tickers and strategies, untagged trades included', () => {
    expect(tradeInScope(trade(), scope({ symbols: ['LTCUSDT'] }))).toBe(true)
    expect(tradeInScope(trade(), scope({ symbols: ['LTCUSDT'], symbolMode: 'exclude' }))).toBe(false)
    expect(strategyKey(null)).toBe('Untagged')
    expect(strategyKey('  ')).toBe('Untagged')
    expect(tradeInScope(trade({ strategy: null }), scope({ strategies: ['Untagged'] }))).toBe(true)
    expect(tradeInScope(trade(), scope({ strategies: ['Untagged'] }))).toBe(false)
  })

  it('lets an open position follow the exchange and ticker only', () => {
    const dated = scope({ from: '2030-01-01', strategies: ['Other'] })
    expect(positionInScope(position(), dated)).toBe(true)
    expect(positionInScope(position(), scope({ symbols: ['BTCUSDT'] }))).toBe(false)
  })

  it('keys a scope by value, whatever the chip order', () => {
    expect(scopeKey(scope({ symbols: ['A', 'B'] }))).toBe(scopeKey(scope({ symbols: ['B', 'A'] })))
    expect(scopeKey(scope({ from: '2026-11-01' }))).not.toBe(scopeKey(OPEN_SCOPE))
  })
})

describe('one coin whatever the exchange spells it', () => {
  it('matches MEXC\'s LTC_USDT when LTCUSDT is picked, and the other way round', () => {
    const mexc = { exchange: 'mexc', symbol: 'LTC_USDT' } as const
    expect(tradeInScope(trade(mexc), scope({ symbols: ['LTCUSDT'] }))).toBe(true)
    expect(positionInScope(position(mexc), scope({ symbols: ['LTCUSDT'] }))).toBe(true)
    expect(tradeInScope(trade(), scope({ symbols: ['LTC_USDT'] }))).toBe(true)
  })

  it('leaves both spellings out when the coin is excluded', () => {
    const without = scope({ symbols: ['LTCUSDT'], symbolMode: 'exclude' })
    expect(tradeInScope(trade({ symbol: 'LTC_USDT' }), without)).toBe(false)
    expect(tradeInScope(trade({ symbol: 'SOLUSDT' }), without)).toBe(true)
  })
})

describe('the link from a strategy card to its page (2026-12-29)', () => {
  it('carries nothing when nothing is filtered', () => {
    expect(strategyPageQuery(OPEN_SCOPE, ['LTCUSDT', 'RENDERUSDT'])).toBe('')
  })

  it('carries the dates and the coins the card was measured on', () => {
    const scope = { ...OPEN_SCOPE, from: '2026-11-01', to: '2026-11-30', symbols: ['LTC_USDT'] }
    expect(strategyPageQuery(scope, ['LTCUSDT'])).toBe('?since=2026-11-01&until=2026-11-30&coins=LTCUSDT')
  })

  it('carries what is LEFT when coins were excluded', () => {
    const scope: TradeScope = { ...OPEN_SCOPE, symbols: ['LTCUSDT'], symbolMode: 'exclude' }
    expect(new URLSearchParams(strategyPageQuery(scope, ['RENDERUSDT', 'SOLUSDT'])).get('coins')).toBe('RENDERUSDT,SOLUSDT')
  })
})
