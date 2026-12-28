/**
 * The user page's first screen (Admin → Users → one user, 2026-12-28): which
 * dates the scoreboard covers, how its strategy rows are ordered, and where
 * each row links. The figures themselves are the API's
 * (`GET /admin/users/{uniId}/scoreboard`); nothing here divides. Pure — no React.
 */
import { rangeFor, type DateRange } from './dateRange'
import { coinKey } from './chart'
import type { TradeScope } from './tradeScope'
import type { AdminExchangeScope, ScoreboardStrategy } from '../types/admin'

const EXCHANGES = ['binance', 'bybit', 'mexc'] as const

export type ScorePeriod = '7d' | '30d' | 'month' | 'all'

/** The switch beside the tabs, in the order it is shown. */
export const SCORE_PERIODS: { value: ScorePeriod; label: string }[] = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: 'month', label: 'This month' },
  { value: 'all', label: 'All time' },
]

export function scorePeriod(raw: string | null | undefined): ScorePeriod {
  return SCORE_PERIODS.find((p) => p.value === raw)?.value ?? 'all'
}

/** The period as inclusive UTC days ('' = open-ended), like every admin filter. */
export function periodRange(period: ScorePeriod, now: Date = new Date()): DateRange {
  return rangeFor(period, { from: '', to: '' }, now)
}

/** "last 7 days" / "this month" / "all time" — for a subtitle or an empty state. */
export function periodWords(period: ScorePeriod): string {
  switch (period) {
    case '7d':
      return 'last 7 days'
    case '30d':
      return 'last 30 days'
    case 'month':
      return 'this month'
    default:
      return 'all time'
  }
}

/** A strategy is "New" for this long after its first closed trade. */
export const NEW_STRATEGY_DAYS = 14

const ts = (iso: string | null | undefined): number | null => {
  if (!iso) return null
  // The API's datetimes are UTC with no zone designator.
  const t = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso.replace(' ', 'T')}Z`)
  return Number.isNaN(t) ? null : t
}

/**
 * New = its first closed trade on these accounts is under 14 days old, or it
 * has never closed one and holds a position now. Judged on the first close
 * EVER, so a "7 days" view cannot make an old strategy look new.
 */
export function isNewStrategy(row: ScoreboardStrategy, now: number = Date.now()): boolean {
  const first = ts(row.first_close_ever)
  if (first === null) return (row.open ?? 0) > 0
  return now - first < NEW_STRATEGY_DAYS * 86_400_000
}

export type ScoreSort = 'last' | 'profit' | 'return' | 'trades'
export type SortDir = 'desc' | 'asc'

/** A row's value under a sort; null sorts last whatever the direction. */
function sortValue(row: ScoreboardStrategy, sort: ScoreSort): number | null {
  switch (sort) {
    case 'profit':
      return row.trades > 0 ? row.realized_pnl_net : null
    case 'return':
      return row.return_pct_net
    case 'trades':
      return row.trades
    default:
      // Something open now is the newest activity there is.
      return (row.open ?? 0) > 0 && row.trades === 0 ? Number.MAX_SAFE_INTEGER : ts(row.last_close)
  }
}

export function sortStrategies(rows: ScoreboardStrategy[], sort: ScoreSort, dir: SortDir): ScoreboardStrategy[] {
  const sign = dir === 'desc' ? -1 : 1
  return [...rows].sort((a, b) => {
    const [x, y] = [sortValue(a, sort), sortValue(b, sort)]
    if (x === null && y === null) return a.strategy.localeCompare(b.strategy)
    if (x === null) return 1
    if (y === null) return -1
    return x === y ? a.strategy.localeCompare(b.strategy) : (x - y) * sign
  })
}

/** Which rows start open: something is held there now, or the strategy is new. */
export function startsOpen(row: ScoreboardStrategy, now: number = Date.now()): boolean {
  return (row.open ?? 0) > 0 || isNewStrategy(row, now)
}

/**
 * A strategy's admin page narrowed to this person and this view: their
 * trades (`owner=u:<uni_id>`), the exchange, the dates, and picked coins
 * (the strategy page has no "exclude" for coins, so an exclude pick is left).
 */
export function strategyPageHref(
  uniId: string,
  key: string,
  scope: Pick<TradeScope, 'exchange' | 'from' | 'to'> & Partial<Pick<TradeScope, 'symbols' | 'symbolMode'>>,
): string {
  const q = new URLSearchParams({ owner: `u:${uniId}` })
  if (scope.exchange && scope.exchange !== 'all') q.set('exchange', scope.exchange)
  if (scope.from || scope.to) {
    q.set('date', 'custom')
    if (scope.from) q.set('from', scope.from)
    if (scope.to) q.set('to', scope.to)
  }
  const symbols = scope.symbols ?? []
  if ((scope.symbolMode ?? 'include') === 'include' && symbols.length > 0) q.set('coins', symbols.join(','))
  return `/admin/strategies/${encodeURIComponent(key)}?${q.toString()}`
}

/**
 * The same person's Performance Analytics → Strategies, narrowed to one
 * strategy (and one coin) over the same exchange and dates.
 */
export function analyticsStrategyHref(
  uniId: string,
  strategy: string,
  view: { exchange: AdminExchangeScope; from: string; to: string; period?: ScorePeriod },
  coin?: string,
): string {
  const q = new URLSearchParams({ tab: 'analytics', view: 'strategies', strats: strategy })
  if (view.exchange !== 'all') q.set('venue', view.exchange)
  if (view.from) q.set('since', view.from)
  if (view.to) q.set('until', view.to)
  if (coin) q.set('coins', coinKey(coin))
  // Overview's own setting rides along, so going back there keeps it.
  if (view.period && view.period !== 'all') q.set('period', view.period)
  return `/admin/users/${uniId}?${q.toString()}`
}

/**
 * The page's five tabs, and the older `?tab=` keys that links and bookmarks
 * still carry (Positions, Invoices, Timeline, Sign-up info each had a tab
 * until 2026-12-28).
 */
export type UserTab = 'overview' | 'trades' | 'analytics' | 'billing' | 'activity'
export type ActivitySection = 'signals' | 'timeline' | 'signup'

/** Tabs the page's exchange pill scopes. Analytics has the same choice in its own filter; Activity has none. */
export const EXCHANGE_SCOPED: readonly UserTab[] = ['overview', 'trades', 'billing']

/**
 * The exchange everything on the page is read for. One choice (`?venue=`)
 * shared by the pill and Analytics' own filter; where neither is on screen
 * (Activity, or a user with one exchange) it is every exchange, so nothing
 * (the P&L card included) is narrowed by a switch nobody can see.
 */
export function exchangeInView(raw: string | null, tab: UserTab, manyExchanges: boolean): AdminExchangeScope {
  const picked = EXCHANGES.find((x) => x === raw)
  const onScreen = tab === 'analytics' || (manyExchanges && EXCHANGE_SCOPED.includes(tab))
  return picked && onScreen ? picked : 'all'
}

export function resolveUserTab(raw: string | null): { tab: UserTab; section?: ActivitySection } {
  switch (raw) {
    case 'trades':
    case 'positions':
      return { tab: 'trades' }
    case 'analytics':
      return { tab: 'analytics' }
    case 'billing':
    case 'invoices':
      return { tab: 'billing' }
    case 'activity':
      return { tab: 'activity' }
    case 'timeline':
      return { tab: 'activity', section: 'timeline' }
    case 'signup':
      return { tab: 'activity', section: 'signup' }
    default:
      return { tab: 'overview' }
  }
}
