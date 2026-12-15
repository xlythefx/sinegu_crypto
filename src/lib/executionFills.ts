/**
 * Admin → Execution quality, the tabs that work from every fill (2026-12-15):
 * Speed vs price (the link between how fast a fill landed and its price, and
 * what being faster would have saved), the spread of fill prices, the coin ×
 * hour heatmap and the Every fill list. The API sends each (signal, account)
 * fill once (`ExecutionFill`); this file only adds them up. Pure, no React.
 *
 * Slippage is in basis points (1 bp = 0.01 %), positive = worse for us.
 */

import { niceTicks } from './chartTicks'
import { displaySymbol } from './chart'
import type { ExecutionFill, ExecutionRole } from '../types/execution'

/**
 * What a fill is measured against. `signal` = the alert's price, falling back
 * to the market on arrival for an alert that carried no price (QuantLab's,
 * the sub-master's, like the Overview's group card); `arrival` = the market
 * when the alert reached us, our own part only (quotes from 13 Dec 2026).
 */
export type SlipBasis = 'signal' | 'arrival'

export function fillSlip(f: ExecutionFill, basis: SlipBasis): number | null {
  return basis === 'arrival' ? f.slip_arrival_bps : (f.slip_signal_bps ?? f.slip_arrival_bps)
}

export function fillCost(f: ExecutionFill, basis: SlipBasis): number | null {
  return basis === 'arrival' ? f.cost_arrival_usd : (f.cost_signal_usd ?? f.cost_arrival_usd)
}

/** Linear-interpolated percentile of an ASCENDING list (the API's method); null when empty. */
export function percentileOf(sorted: ArrayLike<number>, p: number): number | null {
  const n = sorted.length
  if (n === 0) return null
  const rank = (p / 100) * (n - 1)
  const lo = Math.floor(rank)
  const hi = Math.ceil(rank)
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (rank - lo)
}

const ascending = (values: number[]) => [...values].sort((a, b) => a - b)

// --- Speed vs price -------------------------------------------------------

/** Fills slower than this are left out of the trend (rare, and they would steer it alone). */
export const FIT_MAX_MS = 5_000

/** Fills that have a price to compare with on this basis. */
export function measurable(fills: ExecutionFill[], basis: SlipBasis): ExecutionFill[] {
  return fills.filter((f) => fillSlip(f, basis) !== null)
}

/**
 * The day dollar totals per day and per month count from (2026-12-15). The
 * market on arrival is recorded from 13 Dec 2026, and the sub-master's alerts
 * carry no price, so a window can open with days whose fills have nothing to
 * compare with. Those days are missing data, not cheap days: counting them as
 * $0 made the forecast and "about per month" several times too small. So the
 * count starts at the first measurable fill, but only when fills before it
 * could not be measured; a coin that simply did not trade yet keeps the whole
 * window (its quiet days are real $0 days).
 */
export function measuredFrom(fills: ExecutionFill[], basis: SlipBasis, from: string): string {
  let first: string | null = null
  for (const f of fills) {
    if (f.day >= from && fillSlip(f, basis) !== null && (first === null || f.day < first)) first = f.day
  }
  if (first === null) return from
  const start = first
  const gap = fills.some((f) => f.day >= from && f.day < start && fillSlip(f, basis) === null)
  return gap ? start : from
}

/** Below this share of fills, "Our own part" is flagged as a first look only. */
export const THIN_SHARE = 0.25

/**
 * "Our own part" covers too little of the view to stand for the period
 * (the market on arrival exists from 13 Dec 2026), and "Against the alert"
 * would measure more. The page then says so and offers the switch.
 */
export function thinBasis(fills: ExecutionFill[], basis: SlipBasis): boolean {
  if (basis !== 'arrival' || fills.length === 0) return false
  const shown = measurable(fills, 'arrival').length
  return shown / fills.length < THIN_SHARE && measurable(fills, 'signal').length > shown
}

/** Fewer fills than this and the trend is never called clear. */
export const FIT_MIN_FILLS = 30

export interface SpeedFit {
  /** Fills the trend was measured on. */
  n: number
  /** Price change per extra 100 ms, bp (positive = slower fills were worse); null with too few fills. */
  perHundredMs: number | null
  /** Its standard error, bp per 100 ms. */
  se: number | null
  /** At least FIT_MIN_FILLS fills and the slope at least twice its error: a link, not noise. */
  clear: boolean
  /** The line passes through the fills' average time and price. */
  meanMs: number
  meanBps: number
}

/** The trend's price at `ms`, bp; null without a trend. */
export function fitAt(fit: SpeedFit, ms: number): number | null {
  return fit.perHundredMs === null ? null : fit.meanBps + (fit.perHundredMs / 100) * (ms - fit.meanMs)
}

/** A point on the scatter: one fill. */
export interface SpeedPoint {
  ms: number
  bps: number
  usd: number
  role: ExecutionRole
  fill: ExecutionFill
}

export function speedPoints(fills: ExecutionFill[], basis: SlipBasis): SpeedPoint[] {
  const out: SpeedPoint[] = []
  for (const f of fills) {
    const bps = fillSlip(f, basis)
    if (f.first_fill_ms === null || bps === null) continue
    out.push({ ms: f.first_fill_ms, bps, usd: f.notional_usd, role: f.role, fill: f })
  }
  return out
}

/**
 * A straight line through price against time to fill (ordinary least
 * squares, each fill counting once), on fills up to FIT_MAX_MS. With 100 or
 * more fills the top and bottom 1 % of prices are left out, so one freak
 * fill cannot draw the line. Says how sure it is: `clear` only when the
 * slope is at least twice its standard error.
 */
export function speedFit(points: SpeedPoint[]): SpeedFit {
  let pts = points.filter((p) => p.ms <= FIT_MAX_MS)
  if (pts.length >= 100) {
    const sorted = ascending(pts.map((p) => p.bps))
    const lo = percentileOf(sorted, 1) as number
    const hi = percentileOf(sorted, 99) as number
    pts = pts.filter((p) => p.bps >= lo && p.bps <= hi)
  }
  const n = pts.length
  if (n < 3) return { n, perHundredMs: null, se: null, clear: false, meanMs: 0, meanBps: 0 }
  const mx = pts.reduce((s, p) => s + p.ms, 0) / n
  const my = pts.reduce((s, p) => s + p.bps, 0) / n
  let sxx = 0
  let sxy = 0
  for (const p of pts) {
    sxx += (p.ms - mx) ** 2
    sxy += (p.ms - mx) * (p.bps - my)
  }
  if (sxx <= 0) return { n, perHundredMs: null, se: null, clear: false, meanMs: mx, meanBps: my }
  const slope = sxy / sxx
  let rss = 0
  for (const p of pts) rss += (p.bps - (my + slope * (p.ms - mx))) ** 2
  const se = Math.sqrt(rss / (n - 2) / sxx)
  return {
    n,
    perHundredMs: slope * 100,
    se: se * 100,
    clear: n >= FIT_MIN_FILLS && Math.abs(slope) >= 2 * se && slope !== 0,
    meanMs: mx,
    meanBps: my,
  }
}

export interface FasterSaving {
  /** Dollars the trend says would have been saved (negative = it would have cost). */
  usd: number
  /**
   * The same with the trend at two standard errors either side: the range the
   * data allows, low ≤ high. When it spans 0 the true saving could be nothing.
   */
  low: number
  high: number
  /** The same over everything traded on those fills, bp. */
  bps: number
  /** What those fills actually cost against the yardstick, dollars. */
  actualUsd: number
  fills: number
  notional: number
}

/**
 * "What if every order had filled `fasterMs` sooner": each fill's time is cut
 * by that much (never below 0 ms) and its price moved along the trend. An
 * estimate from a correlation, which the page says: it does not prove that
 * speed caused the difference.
 */
export function fasterSaving(points: SpeedPoint[], fit: SpeedFit, fasterMs: number): FasterSaving {
  const perMs = (fit.perHundredMs ?? 0) / 100
  const seMs = (fit.se ?? 0) / 100
  // The saving is the slope times this "exposure" (ms cut × dollars traded),
  // so the range is the slope's range times the same exposure.
  let exposure = 0
  let actualUsd = 0
  let notional = 0
  for (const p of points) {
    const cut = Math.min(Math.max(0, fasterMs), p.ms)
    exposure += (cut / 10_000) * p.usd
    actualUsd += (p.bps / 10_000) * p.usd
    notional += p.usd
  }
  const usd = perMs * exposure
  const a = (perMs - 2 * seMs) * exposure
  const b = (perMs + 2 * seMs) * exposure
  return {
    usd,
    low: Math.min(a, b),
    high: Math.max(a, b),
    bps: notional > 0 ? (usd / notional) * 10_000 : 0,
    actualUsd,
    fills: points.length,
    notional,
  }
}

// --- The spread of fill prices ---------------------------------------------

export interface SlipBin {
  from: number
  to: number
  count: number
}

export interface SlipDistribution {
  n: number
  bins: SlipBin[]
  step: number
  /** Fills beyond the drawn range on each side (the worst and best 1 %). */
  below: number
  above: number
  p50: number | null
  p90: number | null
  p99: number | null
  /** Share of fills at or better than the yardstick (≤ 0 bp), 0–1. */
  atOrBetter: number
}

/**
 * Each fill once (not by size: "1 in 10 fills" is about fills). The bars span
 * the middle 98 % in round steps; what falls outside is counted, not drawn.
 */
export function slipDistribution(values: number[], bars = 24): SlipDistribution {
  const sorted = ascending(values)
  const n = sorted.length
  if (n === 0) return { n, bins: [], step: 1, below: 0, above: 0, p50: null, p90: null, p99: null, atOrBetter: 0 }
  const lo = percentileOf(sorted, 1) as number
  const hi = percentileOf(sorted, 99) as number
  const axis = niceTicks(Math.min(lo, 0), Math.max(hi, 0), bars)
  const bins: SlipBin[] = []
  for (let from = axis.min; from < axis.max - axis.step / 2; from += axis.step) {
    bins.push({ from: Number(from.toFixed(6)), to: Number((from + axis.step).toFixed(6)), count: 0 })
  }
  let below = 0
  let above = 0
  for (const v of sorted) {
    if (v < lo) below++
    else if (v > hi) above++
    else {
      const i = Math.min(bins.length - 1, Math.max(0, Math.floor((v - axis.min) / axis.step)))
      bins[i].count++
    }
  }
  return {
    n,
    bins,
    step: axis.step,
    below,
    above,
    p50: percentileOf(sorted, 50),
    p90: percentileOf(sorted, 90),
    p99: percentileOf(sorted, 99),
    atOrBetter: sorted.filter((v) => v <= 0).length / n,
  }
}

// --- Heatmap ---------------------------------------------------------------

export type HeatRows = 'coin' | 'weekday'

export interface HeatCell {
  fills: number
  notional: number
  /** Size-weighted price difference, bp; null when no fill in it was measured. */
  bps: number | null
  costUsd: number
}

export interface HeatRow {
  key: string
  label: string
  /** The coin's exchange, for a coin row. */
  exchange?: string
  coin?: string
  hours: (HeatCell | null)[]
  total: HeatCell
}

export interface Heatmap {
  rows: HeatRow[]
  /** Every row added, per UTC hour. */
  hours: (HeatCell | null)[]
  total: HeatCell
  /** The colour scale's end: the 95th percentile of the cells' size, at least 1 bp. */
  bound: number
}

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

interface Acc {
  fills: number
  notional: number
  w: number
  ws: number
  cost: number
}

const emptyAcc = (): Acc => ({ fills: 0, notional: 0, w: 0, ws: 0, cost: 0 })

function add(a: Acc, f: ExecutionFill, basis: SlipBasis) {
  a.fills++
  a.notional += f.notional_usd
  const bps = fillSlip(f, basis)
  if (bps !== null && f.notional_usd > 0) {
    a.w += f.notional_usd
    a.ws += bps * f.notional_usd
  }
  a.cost += fillCost(f, basis) ?? 0
}

const cell = (a: Acc): HeatCell => ({ fills: a.fills, notional: a.notional, bps: a.w > 0 ? a.ws / a.w : null, costUsd: a.cost })

/**
 * Price difference per row (a coin, or a weekday) and UTC hour, each cell
 * size-weighted like every figure on the page. Coins come costliest-traded
 * first (by size); weekdays Monday to Sunday, quiet ones included.
 */
export function heatmap(fills: ExecutionFill[], rowsBy: HeatRows, basis: SlipBasis): Heatmap {
  const rows = new Map<string, { acc: Acc; hours: (Acc | null)[]; exchange?: string; coin?: string }>()
  const hours: (Acc | null)[] = Array.from({ length: 24 }, () => null)
  const total = emptyAcc()
  if (rowsBy === 'weekday') {
    for (let d = 1; d <= 7; d++) rows.set(String(d), { acc: emptyAcc(), hours: Array.from({ length: 24 }, () => null) })
  }
  const exchanges = new Set(fills.map((f) => f.exchange))
  for (const f of fills) {
    const key = rowsBy === 'weekday' ? String(f.weekday) : `${f.exchange}|${f.coin}`
    let row = rows.get(key)
    if (!row) {
      row = { acc: emptyAcc(), hours: Array.from({ length: 24 }, () => null), exchange: f.exchange, coin: f.coin }
      rows.set(key, row)
    }
    const h = Math.min(23, Math.max(0, f.hour))
    row.hours[h] ??= emptyAcc()
    add(row.hours[h] as Acc, f, basis)
    add(row.acc, f, basis)
    hours[h] ??= emptyAcc()
    add(hours[h] as Acc, f, basis)
    add(total, f, basis)
  }

  let list = [...rows.entries()].map(([key, r]): HeatRow => ({
    key,
    label:
      rowsBy === 'weekday'
        ? WEEKDAYS[Number(key) - 1]
        : `${displaySymbol(r.coin ?? key)}${exchanges.size > 1 ? ` · ${r.exchange}` : ''}`,
    exchange: r.exchange,
    coin: r.coin,
    hours: r.hours.map((a) => (a ? cell(a) : null)),
    total: cell(r.acc),
  }))
  if (rowsBy === 'coin') list = list.sort((a, b) => b.total.notional - a.total.notional)

  const sizes = ascending(
    list.flatMap((r) => r.hours.filter((c): c is HeatCell => c !== null && c.bps !== null).map((c) => Math.abs(c.bps as number))),
  )
  return {
    rows: list,
    hours: hours.map((a) => (a ? cell(a) : null)),
    total: cell(total),
    bound: Math.max(1, percentileOf(sizes, 95) ?? 1),
  }
}

// --- The Every fill list -----------------------------------------------------

export type FillSort = 'newest' | 'oldest' | 'cost' | 'saved' | 'slowest' | 'fastest' | 'size'

export const FILL_SORTS: { value: FillSort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'cost', label: 'Cost most' },
  { value: 'saved', label: 'Saved most' },
  { value: 'slowest', label: 'Slowest' },
  { value: 'fastest', label: 'Fastest' },
  { value: 'size', label: 'Biggest' },
]

const ROLE_WORDS: Record<ExecutionRole, string> = {
  master: 'master',
  customer: 'customer',
  submaster: 'sub-master',
  staff: 'staff',
}

/** Every word must match the account, coin ("ltc" finds LTCUSDT), exchange or role. */
export function searchFills(fills: ExecutionFill[], query: string): ExecutionFill[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return fills
  return fills.filter((f) => {
    const hay = `${f.account} ${f.uni_id} ${f.coin} ${displaySymbol(f.coin)} ${f.exchange} ${ROLE_WORDS[f.role]}`.toLowerCase()
    return words.every((w) => hay.includes(w))
  })
}

/** A sorted copy. Unmeasured figures sink to the end whatever the direction. */
export function sortFills(fills: ExecutionFill[], sort: FillSort, basis: SlipBasis): ExecutionFill[] {
  const key = (f: ExecutionFill): number | null => {
    switch (sort) {
      case 'newest':
      case 'oldest':
        return f.at ? Date.parse(f.at) : null
      case 'cost':
      case 'saved':
        return fillCost(f, basis)
      case 'slowest':
      case 'fastest':
        return f.first_fill_ms
      case 'size':
        return f.notional_usd
    }
  }
  const down = sort === 'newest' || sort === 'cost' || sort === 'slowest' || sort === 'size'
  return fills
    .map((f, i) => ({ f, i, k: key(f) }))
    .sort((a, b) => {
      if (a.k === null || b.k === null) return a.k === null ? (b.k === null ? a.i - b.i : 1) : -1
      return (down ? b.k - a.k : a.k - b.k) || a.i - b.i
    })
    .map((x) => x.f)
}
