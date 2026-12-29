/**
 * Strategies → Sizing (2026-12-11): the math behind the tab, pure.
 *
 * Every % here is the platform's one return %: each close carries `share`,
 * what it adds to its scope's return (the API's ReturnCalculator), and a
 * stretch's % is its UTC days ADDED, each day rounded to 2 dp first — the
 * same way every other screen adds days. Nothing divides by a balance here.
 *
 * "What if" scales each close by the size picked ÷ the size its entries were
 * actually placed at (a streak step included): every entry at that size, the
 * loss / win steps left out. Same balance, so its % scales the same way.
 */
import type { ExchangeKind } from '../types/exchanges'
import type { SizingChange, SizingCoin, SizingPeriod, SizingScope, SizingTrade } from '../types/strategySizing'

/** The UTC day of a stored 'YYYY-MM-DD HH:MM:SS'. */
export function utcDay(at: string): string {
  return at.slice(0, 10)
}

/** A stored UTC timestamp in ms ('YYYY-MM-DD HH:MM:SS', no zone = UTC). */
export function atMs(at: string): number {
  const iso = at.includes('T') ? at : at.replace(' ', 'T')
  return Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`)
}

const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * The period a close belongs to: the one it was OPENED in (its first entry),
 * else the one it closed in. A trade opened at 120 and closed after the size
 * went back to 60 is a 120 trade.
 */
export function periodIndexOf(t: SizingTrade, periods: SizingPeriod[]): number {
  const at = t.opened_at ?? t.closed_at
  let hit = 0
  periods.forEach((p, i) => {
    if (p.from <= at) hit = i
  })
  return hit
}

/** How much bigger (or smaller) the close would have been at `size`. */
export function sizeFactor(t: SizingTrade, size: number | null): number {
  if (size === null || !(size > 0)) return 1
  const used = t.size_used ?? t.base_size
  return used && used > 0 ? size / used : 1
}

export interface SizingSummary {
  trades: number
  wins: number
  /** 0–100 over the closes whose result is in; null with none. */
  winRate: number | null
  /** After fees. */
  pnl: number
  /** The days' % added; null when no close could be measured. */
  pct: number | null
  /** `pct` over the measured closes — fair across stretches of different length. */
  perTrade: number | null
  /** The same closes at the "what if" size. */
  whatIfPct: number | null
  whatIfPnl: number
  /** Closes with no balance on record: left out of the %, counted here. */
  unmeasured: number
}

/** One set of closes summed: the days' % added, $, win rate, "what if". */
export function summarize(trades: SizingTrade[], whatIfSize: number | null = null): SizingSummary {
  const days = new Map<string, { pct: number; whatIf: number }>()
  let pnl = 0
  let whatIfPnl = 0
  let wins = 0
  let settled = 0
  let measured = 0
  let unmeasured = 0
  for (const t of trades) {
    const k = sizeFactor(t, whatIfSize)
    pnl += t.pnl ?? 0
    whatIfPnl += (t.pnl ?? 0) * k
    if (t.pnl !== null) settled++
    if ((t.pnl ?? 0) > 0) wins++
    if (t.share === null) {
      if (t.pnl !== null) unmeasured++
      continue
    }
    measured++
    const d = days.get(utcDay(t.closed_at)) ?? { pct: 0, whatIf: 0 }
    d.pct += t.share
    d.whatIf += t.share * k
    days.set(utcDay(t.closed_at), d)
  }
  let pct = 0
  let whatIf = 0
  for (const d of days.values()) {
    pct += round2(d.pct)
    whatIf += round2(d.whatIf)
  }
  const n = trades.length
  return {
    trades: n,
    wins,
    winRate: settled ? (wins / settled) * 100 : null,
    pnl: round2(pnl),
    pct: measured ? round2(pct) : null,
    perTrade: measured ? pct / measured : null,
    whatIfPct: measured ? round2(whatIf) : null,
    whatIfPnl: round2(whatIfPnl),
    unmeasured,
  }
}

export interface CurvePoint {
  /** The day's last close, ms. */
  at: number
  day: string
  /** Running totals from the first day shown. */
  pct: number
  pnl: number
  whatIfPct: number
  whatIfPnl: number
  /** Closes that day. */
  trades: number
}

/**
 * The running result, one point per UTC day that closed a trade (each day's
 * % rounded like `summarize`, so the last point equals its total).
 */
export function dailyCurve(trades: SizingTrade[], whatIfSize: number | null = null): CurvePoint[] {
  const byDay = new Map<string, SizingTrade[]>()
  for (const t of [...trades].sort((a, b) => a.closed_at.localeCompare(b.closed_at))) {
    const list = byDay.get(utcDay(t.closed_at)) ?? []
    list.push(t)
    byDay.set(utcDay(t.closed_at), list)
  }
  const out: CurvePoint[] = []
  let pct = 0
  let pnl = 0
  let whatIfPct = 0
  let whatIfPnl = 0
  for (const [day, list] of byDay) {
    let dayPct = 0
    let dayWhatIf = 0
    for (const t of list) {
      const k = sizeFactor(t, whatIfSize)
      pnl += t.pnl ?? 0
      whatIfPnl += (t.pnl ?? 0) * k
      if (t.share !== null) {
        dayPct += t.share
        dayWhatIf += t.share * k
      }
    }
    pct = round2(pct + round2(dayPct))
    whatIfPct = round2(whatIfPct + round2(dayWhatIf))
    out.push({
      at: atMs(list[list.length - 1].closed_at),
      day,
      pct,
      pnl: round2(pnl),
      whatIfPct,
      whatIfPnl: round2(whatIfPnl),
      trades: list.length,
    })
  }
  return out
}

/** Closes whose UTC close day falls in [from, to] ('' = open end). */
export function closedBetween(trades: SizingTrade[], from: string, to: string): SizingTrade[] {
  return trades.filter((t) => {
    const d = utcDay(t.closed_at)
    return (!from || d >= from) && (!to || d <= to)
  })
}

/** Every strategy that closed a trade on the coin, most trades first. */
export function strategiesOf(trades: SizingTrade[]): string[] {
  const counts = new Map<string, number>()
  for (const t of trades) {
    const k = (t.strategy ?? '').trim() || 'Untagged'
    counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k)
}

export function strategyOf(t: SizingTrade): string {
  return (t.strategy ?? '').trim() || 'Untagged'
}

/** "60" / "0.005" — a size as an admin typed it, no float noise. */
export function fmtSize(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  return String(Number(n.toPrecision(10)))
}

/** "60 → 120", or "max 180 → 360" when only the max moved. */
export function changeLabel(c: SizingChange): string {
  const baseMoved = c.base_from !== c.base_to
  if (baseMoved) return `${fmtSize(c.base_from)} → ${fmtSize(c.base_to)}`
  return `max ${fmtSize(c.max_from)} → ${fmtSize(c.max_to)}`
}

/** The sizes a "what if" chip offers: every base size the coin has had, ascending. */
export function sizeChoices(periods: SizingPeriod[], current: number | null): number[] {
  const set = new Set<number>()
  for (const p of periods) if (p.base_size && p.base_size > 0) set.add(p.base_size)
  if (current && current > 0) set.add(current)
  return [...set].sort((a, b) => a - b)
}

/** Whole days a period has been live (at least 1). */
export function periodDays(p: SizingPeriod, now: number = Date.now()): number {
  const end = p.to ? atMs(p.to) : now
  return Math.max(1, Math.round((end - atMs(p.from)) / 86_400_000))
}

/* ── The coin picker ─────────────────────────────────────────────────── */

/** Closes a coin has in the view picked: the master's, or everyone's. */
export function coinCount(c: SizingCoin, who: SizingScope): number {
  return who === 'master' ? c.master_trades : c.trades
}

/** The newest close in the view picked (UTC 'YYYY-MM-DD HH:MM:SS'), or null. */
export function coinLastClosed(c: SizingCoin, who: SizingScope): string | null {
  return who === 'master' ? c.master_last_closed_at : c.last_closed_at
}

/** "RENDERUSDT", "render/usdt", "Render" → the letters a search compares. */
const searchKey = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '')

export interface CoinGroup {
  exchange: ExchangeKind
  /** Coins with closes in this view, most first (ties A–Z). */
  active: SizingCoin[]
  /** Coins with none in this view, A–Z — still pickable. */
  quiet: SizingCoin[]
}

/**
 * The picker's list: coins matching `query` (any part of the ticker, so
 * "rend", "LTC/USDT" and "ltc_usdt" all work), on `exchange` or every one,
 * grouped by exchange in the usual order. Groups with no match are dropped.
 */
export function rankCoins(
  coins: SizingCoin[],
  who: SizingScope,
  query = '',
  exchange: ExchangeKind | 'all' = 'all',
): CoinGroup[] {
  const q = searchKey(query)
  const order: ExchangeKind[] = ['binance', 'bybit', 'mexc']
  const byName = (a: SizingCoin, b: SizingCoin) => a.ticker.localeCompare(b.ticker)
  return order
    .filter((x) => exchange === 'all' || x === exchange)
    .map((x) => {
      const mine = coins.filter((c) => c.exchange === x && (!q || searchKey(c.ticker).includes(q)))
      return {
        exchange: x,
        active: mine
          .filter((c) => coinCount(c, who) > 0)
          .sort((a, b) => coinCount(b, who) - coinCount(a, who) || byName(a, b)),
        quiet: mine.filter((c) => coinCount(c, who) === 0).sort(byName),
      }
    })
    .filter((g) => g.active.length + g.quiet.length > 0)
}

/* ── The guide's live example ────────────────────────────────────────── */

export interface WhatIfExample {
  trade: SizingTrade
  /** The size it was opened at. */
  used: number
  /** The "what if" size. */
  size: number
  /** Its share of the return as it happened, and at `size` (% points). */
  actual: number
  whatIf: number
}

/**
 * The close the "what if" moves most, to explain the teal line with a real
 * trade of the coin on screen. Null when every close was opened at that size
 * (the teal line then sits on the gold one).
 */
export function whatIfExample(trades: SizingTrade[], size: number | null): WhatIfExample | null {
  if (size === null || !(size > 0)) return null
  let best: WhatIfExample | null = null
  for (const t of trades) {
    const used = t.size_used ?? t.base_size
    if (t.share === null || !used || !(used > 0) || Math.abs(used - size) < 1e-9) continue
    const whatIf = t.share * (size / used)
    if (!best || Math.abs(whatIf - t.share) > Math.abs(best.whatIf - best.actual)) {
      best = { trade: t, used, size, actual: t.share, whatIf }
    }
  }
  return best
}
