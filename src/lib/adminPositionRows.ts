/** Pure admin-positions row building — no React. Turns the raw
 *  `/admin/positions` payload into the rows the table renders, in either of
 *  the two views the admin can switch between:
 *
 *  - `grouped` — same account + ticker merged into ONE row with a count pill
 *    (the overview: how much of a symbol an account is carrying).
 *  - `rows`    — every DB row on its own line, carrying its own id, side and
 *    quantity, so a single position/trade can be found and deleted.
 *
 *  Both views come out of here as the SAME `PositionRow` shape, so the table
 *  renders one body and the view only decides how many ids each line owns. */

import type { AdminOpenPosition, AdminPastTrade, CloseSource } from '../types/admin'
import type { FeeSource, TradeStreak } from '../types/dashboard'
import { displaySymbol } from './chart'
import { closedTradeSide, openPositionSide, type TradeSide } from './tradeSide'

export type PositionView = 'grouped' | 'rows'

/** A merged line's fee source: the one value its rows share, or `mixed`. */
export type RowFeeSource = FeeSource | 'mixed'

/** Who closed a past trade: `outside` = on the exchange without the bot,
 *  `bot` = the engine's exit. A trade that was never judged (null — old
 *  history, sandbox rows, the last few minutes) matches `all` only. */
export type ClosedByFilter = 'all' | 'outside' | 'bot'
export const CLOSED_BY_VALUES: ClosedByFilter[] = ['all', 'outside', 'bot']

/** Every filter the toolbar owns. `all` means "no filter on this facet". */
export interface PositionFilters {
  search: string
  /** `binance_accounts.id` as a string, or `all`. */
  account: string
  ticker: string
  broker: string
  /** Past trades only — open positions have not been closed by anyone. */
  closedBy: ClosedByFilter
}

export const EMPTY_FILTERS: PositionFilters = {
  search: '',
  account: 'all',
  ticker: 'all',
  broker: 'all',
  closedBy: 'all',
}

/** `withClosedBy` = false where the "Closed by" facet does not apply (open
 *  positions), so a value left over from the past tab is not counted. */
export function hasActiveFilters(f: PositionFilters, withClosedBy = true): boolean {
  return (
    f.search.trim() !== '' ||
    f.account !== 'all' ||
    f.ticker !== 'all' ||
    f.broker !== 'all' ||
    (withClosedBy && f.closedBy !== 'all')
  )
}

/** One past trade against the "Closed by" facet. */
export function matchesClosedBy(t: AdminPastTrade, closedBy: ClosedByFilter): boolean {
  return closedBy === 'all' || (t.close_source ?? null) === closedBy
}

/** One account as offered by the "per user" filter. */
export interface AccountOption {
  id: number
  name: string
}

/** One rendered table line — a merged group or a single DB row. */
export interface PositionRow {
  key: string
  /** Every DB id this line stands for; delete acts on all of them. */
  ids: number[]
  count: number
  /** The DB id, set only in the per-row view (null when merged). */
  rowId: number | null
  accountId: number | null
  accountName: string | null
  accountBalance: number
  symbol: string
  price: number
  /** Entry price, averaged over the rows that carry one on a merged line; null
   *  when none recorded it. Open positions: the exchange's average entry. */
  entryPrice: number | null
  pnl: number
  /** A single closed trade whose result is not in yet (`pnl` is 0 for it). */
  pending?: boolean
  /** Closed trades only: exchange fee already out of `pnl` (summed on a
   *  merged line; null when no row carries one). Open positions: null. */
  fee: number | null
  /** Closed trades only; `mixed` when a merged line's rows disagree. */
  feeSource: RowFeeSource
  /** What the row editor edits — per-row only; a merge can span both. Open
   *  positions: the stored `position_side` (LONG / SHORT / BOTH). Closed
   *  trades: the trade's direction, LONG / SHORT — never the closing order. */
  side: string | null
  /** The direction the table prints (LONG / SHORT), resolved once here: a
   *  closed trade's `position_side`, else its closing order (BUY closes a
   *  short); an open BOTH row by the sign of its size. Per-row only. */
  direction: TradeSide | null
  /** Position size in coins. A single row keeps the stored sign (an open
   *  SHORT is negative — the editor writes it back as-is); a merged line
   *  carries the sum of SIZES, unsigned, since a long and a short on the same
   *  coin are both held, not cancelled out. */
  qty: number | null
  /** USDT value of that size: |qty| × price (the mark now for an open
   *  position, the exit for a closed trade), summed on a merged line; null
   *  when no row has a price. Optional so a row built by hand (the P&L
   *  calendar's editor) need not invent one. */
  sizeValue?: number | null
  strategy: string | null
  /** Closed trades only. */
  closedAt: string | null
  broker: string
  /** Closed trades only: who closed it (null = not judged, or a merged line
   *  whose rows disagree). Optional so callers building a row by hand
   *  (the P&L calendar's editor) need not invent one. */
  closeSource?: CloseSource
  /** The streak step that sized it (null = normal size) — a closed trade's
   *  from its close row, an open position's from its entry tag. A merged
   *  open line carries one only when every position it merges agrees; a
   *  merged closed line spans trades, so it never does. */
  streak?: TradeStreak | null
}

type AnyRow = AdminOpenPosition | AdminPastTrade

function strategyOf(r: AnyRow): string {
  return 'strategy' in r ? (r.strategy ?? '') : ''
}

/** Every field a search term may match, lowercased once per row. */
function haystack(r: AnyRow): string {
  return [
    r.id,
    r.account_id ?? '',
    r.account_name ?? '',
    r.symbol,
    displaySymbol(r.symbol),
    r.broker,
    strategyOf(r),
  ]
    .join(' ')
    .toLowerCase()
}

/** Facets are AND-ed, and every whitespace-separated search term must match —
 *  so "master ltc" narrows to that account's LTC rows. "Closed by" applies to
 *  past trades only; an open position ignores it. */
export function matchesFilters(r: AnyRow, f: PositionFilters): boolean {
  if (f.account !== 'all' && String(r.account_id ?? '') !== f.account) return false
  if (f.ticker !== 'all' && r.symbol !== f.ticker) return false
  if (f.broker !== 'all' && r.broker !== f.broker) return false
  if ('closed_at' in r && !matchesClosedBy(r, f.closedBy)) return false
  const q = f.search.trim().toLowerCase()
  if (!q) return true
  const hay = haystack(r)
  return q.split(/\s+/).every((term) => hay.includes(term))
}

/** Accounts present in the payload, for the "per user" select. */
export function accountOptions(
  positions: AdminOpenPosition[],
  trades: AdminPastTrade[],
): AccountOption[] {
  const byId = new Map<number, string>()
  for (const r of [...positions, ...trades]) {
    if (r.account_id != null && !byId.has(r.account_id)) {
      byId.set(r.account_id, r.account_name ?? `Account ${r.account_id}`)
    }
  }
  return Array.from(byId, ([id, name]) => ({ id, name })).sort((a, b) =>
    a.name.localeCompare(b.name),
  )
}

/** Whether two rows were sized by the same streak step (both normal = same). */
function sameStreak(a: TradeStreak | null, b: TradeStreak | null): boolean {
  if (a === null || b === null) return a === b
  return (
    a.kind === b.kind &&
    a.run === b.run &&
    a.effect === b.effect &&
    (a.step ?? null) === (b.step ?? null) &&
    (a.size ?? null) === (b.size ?? null) &&
    (a.base_size ?? null) === (b.base_size ?? null)
  )
}

/** USDT value of one row's size; null when the row has no price to value it at. */
function sizeValueOf(qty: number, price: number): number | null {
  return price > 0 ? Math.abs(qty) * price : null
}

function byAccountThenSymbol(a: PositionRow, b: PositionRow): number {
  return (
    (a.accountName ?? '').localeCompare(b.accountName ?? '') ||
    a.symbol.localeCompare(b.symbol) ||
    (a.rowId ?? 0) - (b.rowId ?? 0)
  )
}

/** Open positions → table rows. */
export function buildPositionRows(
  rows: AdminOpenPosition[],
  view: PositionView,
): PositionRow[] {
  if (view === 'rows') {
    return rows
      .map((p) => ({
        key: `p${p.id}`,
        ids: [p.id],
        count: 1,
        rowId: p.id,
        accountId: p.account_id,
        accountName: p.account_name,
        accountBalance: p.account_balance,
        symbol: p.symbol,
        price: p.price,
        entryPrice: p.entry_price ?? null,
        pnl: p.unrealized_pnl,
        fee: null,
        feeSource: null,
        side: p.position_side || null,
        direction: openPositionSide(p.position_side, p.position_amt),
        qty: p.position_amt,
        sizeValue: sizeValueOf(p.position_amt, p.price),
        strategy: null,
        closedAt: null,
        broker: p.broker,
        streak: p.streak ?? null,
      }))
      .sort(byAccountThenSymbol)
  }

  const map = new Map<
    string,
    PositionRow & { priceSum: number; entrySum: number; entryCount: number }
  >()
  for (const p of rows) {
    const key = `${p.account_id}|${p.symbol}`
    const entry = p.entry_price ?? null
    const g = map.get(key)
    if (g) {
      g.ids.push(p.id)
      g.count += 1
      g.pnl += p.unrealized_pnl
      g.priceSum += p.price
      if (entry !== null) {
        g.entrySum += entry
        g.entryCount += 1
      }
      g.qty = (g.qty ?? 0) + Math.abs(p.position_amt)
      g.sizeValue = sumKnown(g.sizeValue ?? null, sizeValueOf(p.position_amt, p.price))
      if (!sameStreak(g.streak ?? null, p.streak ?? null)) g.streak = null
    } else {
      map.set(key, {
        key,
        ids: [p.id],
        count: 1,
        rowId: null,
        accountId: p.account_id,
        accountName: p.account_name,
        accountBalance: p.account_balance,
        symbol: p.symbol,
        price: 0,
        priceSum: p.price,
        entryPrice: null,
        entrySum: entry ?? 0,
        entryCount: entry === null ? 0 : 1,
        pnl: p.unrealized_pnl,
        fee: null,
        feeSource: null,
        side: null,
        direction: null,
        qty: Math.abs(p.position_amt),
        sizeValue: sizeValueOf(p.position_amt, p.price),
        strategy: null,
        closedAt: null,
        broker: p.broker,
        streak: p.streak ?? null,
      })
    }
  }
  return Array.from(map.values())
    .map(({ priceSum, entrySum, entryCount, ...g }) => ({
      ...g,
      price: priceSum / g.count,
      entryPrice: entryCount > 0 ? entrySum / entryCount : null,
    }))
    .sort(byAccountThenSymbol)
}

/** Sum of two figures a merged line's rows may or may not carry (fees, size
 *  values); null only when neither does. */
function sumKnown(a: number | null, b: number | null): number | null {
  if (a === null) return b
  if (b === null) return a
  return a + b
}

function mergeFeeSource(a: RowFeeSource, b: FeeSource): RowFeeSource {
  return a === b ? a : 'mixed'
}

/** Closed trades → table rows, newest close first. */
export function buildTradeRows(
  rows: AdminPastTrade[],
  view: PositionView,
): PositionRow[] {
  if (view === 'rows') {
    return rows
      .map((t) => ({
        key: `t${t.id}`,
        ids: [t.id],
        count: 1,
        rowId: t.id,
        accountId: t.account_id,
        accountName: t.account_name,
        accountBalance: t.account_balance,
        symbol: t.symbol,
        price: t.price,
        entryPrice: t.entry_price ?? null,
        pnl: t.realized_pnl,
        pending: t.result_pending === true,
        fee: t.exchange_fee,
        feeSource: t.fee_source,
        side: closedTradeSide(t.position_side, t.side),
        direction: closedTradeSide(t.position_side, t.side),
        qty: t.position_amt,
        sizeValue: sizeValueOf(t.position_amt, t.price),
        strategy: t.strategy,
        closedAt: t.closed_at,
        broker: t.broker,
        closeSource: t.close_source ?? null,
        streak: t.streak ?? null,
      }))
      .sort((a, b) => ((a.closedAt ?? '') < (b.closedAt ?? '') ? 1 : -1))
  }

  const map = new Map<
    string,
    PositionRow & {
      priceSum: number
      entrySum: number
      entryCount: number
      strategies: Set<string>
    }
  >()
  for (const t of rows) {
    const key = `${t.account_id}|${t.symbol}`
    const entry = t.entry_price ?? null
    const g = map.get(key)
    if (g) {
      g.ids.push(t.id)
      g.count += 1
      g.pnl += t.realized_pnl
      if (entry !== null) {
        g.entrySum += entry
        g.entryCount += 1
      }
      g.fee = sumKnown(g.fee, t.exchange_fee)
      g.feeSource = mergeFeeSource(g.feeSource, t.fee_source)
      g.priceSum += t.price
      g.qty = (g.qty ?? 0) + Math.abs(t.position_amt)
      g.sizeValue = sumKnown(g.sizeValue ?? null, sizeValueOf(t.position_amt, t.price))
      // A merged line names a closer only when every row agrees.
      if ((g.closeSource ?? null) !== (t.close_source ?? null)) g.closeSource = null
      if (t.strategy) g.strategies.add(t.strategy)
      if (g.closedAt === null || t.closed_at > g.closedAt) g.closedAt = t.closed_at
    } else {
      map.set(key, {
        key,
        ids: [t.id],
        count: 1,
        rowId: null,
        accountId: t.account_id,
        accountName: t.account_name,
        accountBalance: t.account_balance,
        symbol: t.symbol,
        price: 0,
        priceSum: t.price,
        entryPrice: null,
        entrySum: entry ?? 0,
        entryCount: entry === null ? 0 : 1,
        pnl: t.realized_pnl,
        fee: t.exchange_fee,
        feeSource: t.fee_source,
        side: null,
        direction: null,
        qty: Math.abs(t.position_amt),
        sizeValue: sizeValueOf(t.position_amt, t.price),
        strategy: null,
        closedAt: t.closed_at,
        broker: t.broker,
        closeSource: t.close_source ?? null,
        strategies: new Set(t.strategy ? [t.strategy] : []),
      })
    }
  }
  return Array.from(map.values())
    .map(({ priceSum, entrySum, entryCount, strategies, ...g }) => ({
      ...g,
      price: priceSum / g.count,
      entryPrice: entryCount > 0 ? entrySum / entryCount : null,
      strategy:
        strategies.size === 0
          ? null
          : strategies.size === 1
            ? [...strategies][0]
            : 'Multiple',
    }))
    .sort((a, b) => ((a.closedAt ?? '') < (b.closedAt ?? '') ? 1 : -1))
}
