/**
 * Which of a user's positions and closed trades fall inside a filter view —
 * the client-side twin of the Performance Analytics filters
 * (`AnalyticsController`: exchange, close date, ticker chips, strategy chips),
 * so a list of trades shown beside the page's figures holds exactly the trades
 * those figures were computed from. Pure — no React.
 *
 * Rules copied from the API, so the two cannot drift:
 * - a close's DAY is the first 10 characters of `closed_at` (a UTC string),
 *   both ends inclusive, '' = open-ended;
 * - a ticker matches by `coinKey`, so Binance's LTCUSDT and MEXC's LTC_USDT
 *   are one coin (compared as written until 2026-12-28, which dropped MEXC);
 * - a trade with no strategy is "Untagged", so it can be picked too;
 * - an empty chip selection passes everything, whatever its mode.
 */
import { coinKey } from './chart'
import type { AdminOpenPosition, AdminPastTrade } from '../types/admin'
import type { ChipMode } from '../types/analytics'

/** The strategy key of a trade with none (`AnalyticsController::UNTAGGED`). */
export const UNTAGGED_STRATEGY = 'Untagged'

export interface TradeScope {
  /** 'all' or an exchange key ('binance', 'mexc', 'bybit'). */
  exchange: string
  /** 'YYYY-MM-DD' or '' (no lower bound). */
  from: string
  /** 'YYYY-MM-DD' or '' (no upper bound). */
  to: string
  symbols: string[]
  symbolMode: ChipMode
  strategies: string[]
  strategyMode: ChipMode
}

export const OPEN_SCOPE: TradeScope = {
  exchange: 'all',
  from: '',
  to: '',
  symbols: [],
  symbolMode: 'include',
  strategies: [],
  strategyMode: 'include',
}

export function strategyKey(raw: string | null | undefined): string {
  const key = (raw ?? '').trim()
  return key === '' ? UNTAGGED_STRATEGY : key
}

function passes(selected: string[], mode: ChipMode, value: string): boolean {
  if (selected.length === 0) return true
  const has = selected.includes(value)
  return mode === 'include' ? has : !has
}

function passesCoin(scope: TradeScope, symbol: string | null | undefined): boolean {
  return passes(scope.symbols.map(coinKey), scope.symbolMode, coinKey(symbol ?? ''))
}

function inExchange(scope: TradeScope, exchange: string | undefined): boolean {
  return scope.exchange === 'all' || (exchange ?? 'binance') === scope.exchange
}

/** The fields of a closed trade the view filters on — an admin row and the
 *  trader's own `PastPosition` both carry them. */
export type ScopedTrade = Pick<AdminPastTrade, 'closed_at' | 'symbol' | 'strategy'> & {
  exchange?: string
}

/** One closed trade against every facet of the view. */
export function tradeInScope(t: ScopedTrade, scope: TradeScope): boolean {
  const day = (t.closed_at ?? '').slice(0, 10)
  return (
    inExchange(scope, t.exchange) &&
    (scope.from === '' || day >= scope.from) &&
    (scope.to === '' || day <= scope.to) &&
    passesCoin(scope, t.symbol) &&
    passes(scope.strategies, scope.strategyMode, strategyKey(t.strategy))
  )
}

/**
 * One OPEN position against the view. Dates do not apply (it is open now),
 * and neither does a strategy: an open position carries no strategy until it
 * closes — the same reason the API leaves unrealized P&L out of a chip view.
 */
export function positionInScope(p: AdminOpenPosition, scope: TradeScope): boolean {
  return inExchange(scope, p.exchange) && passesCoin(scope, p.symbol)
}

/** A stable string for a scope — a React key, or a "did the view change" test. */
export function scopeKey(scope: TradeScope): string {
  return [
    scope.exchange,
    scope.from,
    scope.to,
    scope.symbolMode,
    [...scope.symbols].sort().join(','),
    scope.strategyMode,
    [...scope.strategies].sort().join(','),
  ].join('|')
}

/**
 * The query a strategy card's link carries to that strategy's own page, so the
 * page opens on what the card showed: the dates, and — with a ticker filter on —
 * the coins the card was measured on (`coins`, its own; so an EXCLUDE filter
 * arrives as the coins that were left). The coins were dropped until
 * 2026-12-29: a card reading +$4 for one coin opened on +$116 for all of them.
 */
export function strategyPageQuery(scope: TradeScope, coins: string[]): string {
  const q: string[] = []
  if (scope.from) q.push(`since=${scope.from}`)
  if (scope.to) q.push(`until=${scope.to}`)
  if (scope.symbols.length > 0 && coins.length > 0) q.push(`coins=${coins.map(encodeURIComponent).join(',')}`)
  return q.length > 0 ? `?${q.join('&')}` : ''
}
