/**
 * Pure derivations behind the landing page's verified track record — turns the
 * `/public/track-record` daily series into stat-card strings and SVG chart
 * geometry. No React.
 */

import { axisTicks4, coinKey, displaySymbol, linePath } from './chart'
import { fmtShortDate, fmtShortMonth, fmtSignedPct } from './format'
import type { TrackRecordPoint, TrackRecordStats } from '../types/publicStats'

export type ChartMode = 'cumulative' | 'daily' | 'monthly'

/**
 * Which of the master's markets the landing page publishes. Empty = every
 * trade, on every coin the master has ever traded.
 *
 * 2026-09-18 → 2026-11-25 it was LTC/USDT alone. Widened at the user's
 * request on 2026-11-25, when no LTC trade had closed for a month and the
 * page's "latest trades" read a month old; the coins no longer traded are
 * then taken out again by `LANDING_TRACK_RECORD_EXCLUDE` below (same day,
 * the user's call), so a new coin still appears by itself.
 *
 * If it is ever narrowed again: the API filters the trades and echoes the
 * list as `symbols`, so the page can say what it covers.
 */
export const LANDING_TRACK_RECORD_SYMBOLS: readonly string[] = []

/**
 * Coins the landing page leaves OUT: ones the master no longer trades
 * (2026-11-25, the user's call, the same day the page was widened). An
 * exclude list, not an include list, so a coin added later appears on its
 * own. That day: every coin +36.38% / 389 trades; without these two
 * +44.84% / 334 (BTC and ALGO had lost -8.46% between them). Because that
 * raises the published figure, the page ALWAYS says it leaves retired coins
 * out (`recordScopeNote`) - never drop that sentence while this is non-empty.
 */
export const LANDING_TRACK_RECORD_EXCLUDE: readonly string[] = ['BTCUSDT', 'ALGOUSDT']

/** The coins a record's trades cover, as short names ("LTC"), A-Z. */
export function recordCoins(series: TrackRecordPoint[]): string[] {
  const names = new Map<string, string>()
  for (const point of series) {
    for (const asset of point.assets ?? []) {
      const key = coinKey(asset.symbol)
      if (!names.has(key)) names.set(key, displaySymbol(asset.symbol).split('/')[0])
    }
  }
  return [...names.values()].sort()
}

/** "LTC, RENDER and SANTOS" */
function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/**
 * The sentence that says what the published record covers - and, whenever
 * coins were excluded, that it leaves them out. Null when there is nothing
 * to describe (no trades, or an old payload with no per-day assets).
 */
export function recordScopeNote(series: TrackRecordPoint[], excluded: readonly string[]): string | null {
  const coins = recordCoins(series)
  if (coins.length === 0) return null
  const covers = `Covers ${joinNames(coins)}.`
  return excluded.length > 0 ? `${covers} Coins we no longer trade are left out.` : covers
}

/**
 * The three views share ONE basis since 2026-12-01 — the one every % on the
 * platform uses: each trade's profit over the balance it was sized on, added
 * per UTC day; the cumulative line and the monthly bars are those days ADDED.
 * So a day reads the same here, on the dashboard's calendar and in the
 * Telegram recap, and the curve ends on the Total Return card above it.
 *
 * Until then the views did not share a denominator (cumulative drew `roc`,
 * P&L over all capital invested; daily and monthly were compounded on Manila
 * days), and each needed a caption to keep them from reading as a
 * contradiction.
 */
/**
 * How each view is DRAWN, and why the two are not interchangeable:
 *
 *  - Cumulative is a LEVEL that carries forward — day two's figure contains
 *    day one's — so the line between two points means something.
 *  - Daily and monthly are SEPARATE signed quantities, one per period; nothing
 *    connects one day's return to the next. Drawn as a line they read as a
 *    continuous track record that dipped, when in fact each bar is its own
 *    result, and a losing day is a red bar below break-even rather than a
 *    downward slope that could equally be a smaller gain.
 */
export const CHART_KIND: Record<ChartMode, 'line' | 'bar'> = {
  cumulative: 'line',
  daily: 'bar',
  monthly: 'bar',
}

export const CHART_MODES: { id: ChartMode; label: string; note: string }[] = [
  {
    id: 'cumulative',
    label: 'Cumulative P&L',
    note: "Every trading day's return added up — it ends on Total Return above.",
  },
  {
    id: 'daily',
    label: 'Daily P&L',
    note: "Each trade's profit over the balance it was sized on, added up per day (UTC).",
  },
  {
    id: 'monthly',
    label: 'Monthly P&L',
    note: "Each month's trading days added up.",
  },
]

/** The cumulative view's value for a point: the days added so far. */
const cumulativeOf = (point: TrackRecordPoint): number => point.cumulative

/**
 * SVG viewBox geometry. The plot is inset by `X0` on the left (room for the
 * axis labels) and by `PAD_Y` top and bottom, so the outermost gridlines land
 * exactly on the first and last axis tick.
 */
export const VB_W = 1200
export const VB_H = 360
export const X0 = 48
export const PLOT_W = 1104
const PAD_Y = 40
const PLOT_BOTTOM = VB_H - PAD_Y

/** How many x-axis labels at most; every other one is hidden on small screens. */
const MAX_X_LABELS = 17

/** Bar geometry. The width is a share of the period's slot, capped so five
 *  monthly bars read as a chart rather than as five blocks; the floor keeps a
 *  year of daily bars from thinning into hairlines. */
const BAR_SLOT_SHARE = 0.62
const BAR_MAX_W = 78
const BAR_MIN_W = 2.5
/** A flat period still gets a visible sliver — 0.00% is a result, not a gap. */
const BAR_MIN_H = 2

const DASH = '—'

export interface StatCard {
  label: string
  value: string
  hint: string
  tone: 'green' | 'red' | 'accent' | ''
}

/** Sign-driven tone; no tone at all while the value is unknown. */
const toneOf = (value: number | null | undefined): StatCard['tone'] =>
  value === null || value === undefined ? '' : value < 0 ? 'red' : 'green'

const pct = (value: number | null | undefined, dp: number): string =>
  value === null || value === undefined ? DASH : fmtSignedPct(value, dp)

export interface PlainStat {
  value: string
  text: string
}

/**
 * The same record in words a first-time visitor reads without a glossary —
 * "58 of 90 days", "+12.34%" — for the landing page's Binance strip.
 * Percentages and counts only (the `/public/*` no-money rule). Empty until the
 * record has a trading day to describe.
 */
export function plainStats(stats: TrackRecordStats | null): PlainStat[] {
  if (!stats || stats.trading_days === 0) return []
  const out: PlainStat[] = [
    {
      value: `${stats.winning_days} of ${stats.trading_days}`,
      text: 'trading days ended in profit',
    },
  ]
  out.push({
    value: `${stats.total_pnl_pct >= 0 ? '+' : '−'}${Math.abs(stats.total_pnl_pct).toFixed(2)}%`,
    text: "every trading day's return, added up",
  })
  out.push({
    value: stats.trades.toLocaleString('en-US'),
    text: `trades closed since ${fmtMonthYear(stats.first_trade_at)}`,
  })
  return out
}

/** "May 2026" from the leading YYYY-MM — zone-free, so no browser shifts it. */
const fmtMonthYear = (date: string): string => {
  const [y, m] = date.slice(0, 7).split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/**
 * The six headline cards. Every figure is a percentage or a count — the API
 * never publishes balances, so there is nothing here to format as money.
 * A null (no winning day yet, no trades yet) renders as an em dash rather
 * than a misleading 0.00%.
 */
export function statCards(stats: TrackRecordStats | null): StatCard[] {
  return [
    {
      // Every trading day's % added — where the cumulative curve ends, and
      // the figure the calendar and the recaps add up the same way.
      label: 'Total Return',
      value: pct(stats?.total_pnl_pct, 2),
      tone: toneOf(stats?.total_pnl_pct),
      hint: 'Daily returns added',
    },
    {
      label: 'Win Rate',
      value: stats?.win_rate == null ? DASH : `${stats.win_rate.toFixed(1)}%`,
      tone: 'accent',
      hint: 'Winning days',
    },
    {
      label: 'Total Trades',
      value: stats ? stats.trades.toLocaleString('en-US') : DASH,
      tone: '',
      hint: 'Executed trades',
    },
    {
      label: 'Avg Daily P&L',
      value: pct(stats?.avg_daily_pct, 2),
      tone: toneOf(stats?.avg_daily_pct),
      hint: 'Per trading day',
    },
    {
      label: 'Avg Win PNL',
      value: pct(stats?.avg_win_pct, 2),
      tone: 'green',
      hint: 'Per winning day',
    },
    {
      label: 'Avg Loss PNL',
      value: pct(stats?.avg_loss_pct, 2),
      tone: 'red',
      hint: 'Per losing day',
    },
  ]
}

/**
 * The record's return over the last `days` CALENDAR days: the days ADDED,
 * like the headline total and every % on the platform (2026-12-01).
 *
 * The window is anchored on the LAST day in the series, not on today: the
 * reader's clock can be anywhere, and anchoring on it would quietly clip a
 * day off the window at some longitudes. So this is "the 30 days ending on
 * the most recent trading day", which is exactly what the figure covers.
 *
 * Null when there is nothing to measure — never 0, which would read as a flat
 * month rather than an empty record.
 */
export function trailingReturnPct(
  series: TrackRecordPoint[],
  days: number,
): number | null {
  if (series.length === 0) return null

  const last = series[series.length - 1].date
  const cutoff = new Date(`${last.slice(0, 10)}T00:00:00Z`)
  cutoff.setUTCDate(cutoff.getUTCDate() - (days - 1))
  const from = cutoff.toISOString().slice(0, 10)

  const window = series.filter((point) => point.date.slice(0, 10) >= from)
  if (window.length === 0) return null

  return Math.round(window.reduce((acc, point) => acc + point.pct, 0) * 100) / 100
}

/** One plotted period plus what the hover readout shows for it. */
export interface ChartMark {
  /** Position as a fraction of the FULL viewBox (X0 inset included), 0..1 —
   *  the overlay is plain HTML over a stretched SVG, so fractions are the only
   *  unit that lands on the line at any container width. */
  xFrac: number
  yFrac: number
  /** YYYY-MM-DD for a day, YYYY-MM for a month. */
  date: string
  /** The view's own figure for the period — see CHART_MODES for its basis. */
  value: number
  /** Closed increments in the period. */
  trades: number
}

/** One signed bar, in local coords (translate by X0). */
export interface ChartBar {
  x: number
  y: number
  width: number
  height: number
  /** Drives the colour; a flat period counts as positive (it is not a loss). */
  positive: boolean
}

export interface ChartModel {
  kind: 'line' | 'bar'
  /** Line view only — the curve, its zero-anchored fill and the end cap, all
   *  in local coords (translate by X0). */
  line: { path: string; areaPath: string; end: { x: number; y: number } } | null
  /** Bar view only, one per period in plot order — same order as `marks`. */
  bars: ChartBar[]
  /** Four gridlines / axis labels, top to bottom. */
  ticks: { value: number; label: string; topPct: number }[]
  /** The 0% baseline — "capital invested" on the cumulative view. */
  zeroY: number
  /** What that line means, printed on it — null on the bar views, where the
   *  bars stand on the line and are coloured by which side they fall, and the
   *  axis already prints 0.00% against it. A label there would only sit on top
   *  of the first bar. */
  baselineLabel: string | null
  /** x positions as a percentage of the full viewBox width. */
  labels: { key: string; text: string; leftPct: number }[]
  /** One per REAL period, in plot order — the cumulative view's synthetic
   *  leading 0% point is not a day and has no mark. */
  marks: ChartMark[]
}

interface PeriodPoint {
  date: string
  value: number
  trades: number
}

/**
 * Each month's daily percentages ADDED into one return per month — the
 * month's figure in Admin → Monthly earnings and the monthly Telegram recap,
 * and the months of a year add back up to that year.
 */
function toMonthly(series: TrackRecordPoint[]): PeriodPoint[] {
  const months = new Map<string, { sum: number; trades: number }>()
  for (const point of series) {
    const key = point.date.slice(0, 7)
    const month = months.get(key) ?? { sum: 0, trades: 0 }
    month.sum += point.pct
    month.trades += point.trades
    months.set(key, month)
  }
  return [...months.entries()].map(([month, { sum, trades }]) => ({
    date: month,
    value: Math.round(sum * 100) / 100,
    trades,
  }))
}

/** Up to `max` evenly spaced items, always including the first and last. */
function sampleEvenly<T>(items: T[], max: number): { item: T; index: number }[] {
  if (items.length <= max) {
    return items.map((item, index) => ({ item, index }))
  }
  return Array.from({ length: max }, (_, i) => {
    const index = Math.round((i * (items.length - 1)) / (max - 1))
    return { item: items[index], index }
  })
}

/**
 * Chart geometry for one mode. Null when there is nothing to draw.
 *
 * The cumulative view gets a leading 0% point so the curve starts on the
 * baseline instead of jumping to day one's return; the daily and monthly views
 * draw each period's own return as a signed bar around a break-even line.
 *
 * Both kinds share the y scale, the ticks and the mark list, so only the
 * horizontal placement differs: a line point sits ON its label (evenly spaced,
 * first and last on the plot edges), a bar sits centred in its own slot.
 */
export function buildChartModel(
  series: TrackRecordPoint[],
  mode: ChartMode,
): ChartModel | null {
  if (series.length === 0) return null

  const points: PeriodPoint[] =
    mode === 'monthly'
      ? toMonthly(series)
      : series.map((p) => ({
          date: p.date,
          value: mode === 'cumulative' ? cumulativeOf(p) : p.pct,
          trades: p.trades,
        }))
  if (points.length === 0) return null

  const kind = CHART_KIND[mode]
  const withBaseline = mode === 'cumulative'
  const values = withBaseline ? [0, ...points.map((p) => p.value)] : points.map((p) => p.value)

  // 0 always sits inside the range so the baseline is visible and the bars (or
  // the fill) have something honest to anchor to.
  const ticks = axisTicks4(Math.min(0, ...values), Math.max(0, ...values))
  const yMin = ticks[0]
  const yMax = ticks[ticks.length - 1]
  const span = yMax - yMin || 1
  const yOf = (value: number) => PLOT_BOTTOM - ((value - yMin) / span) * (PLOT_BOTTOM - PAD_Y)
  const zeroY = yOf(0)

  const step = ticks[1] - ticks[0]
  const tickDp = step >= 10 ? 0 : step >= 1 ? 1 : 2

  const slot = PLOT_W / points.length
  const barW = Math.max(BAR_MIN_W, Math.min(slot * BAR_SLOT_SHARE, BAR_MAX_W))
  const offset = withBaseline ? 1 : 0
  const stepX = PLOT_W / Math.max(values.length - 1, 1)
  /** Where period `index` is drawn, in local coords. */
  const xOf = (index: number) =>
    kind === 'bar' ? slot * (index + 0.5) : (index + offset) * stepX

  let line: ChartModel['line'] = null
  if (kind === 'line') {
    const path = linePath(values, PLOT_W, VB_H, PAD_Y, yMin, yMax)
    line = {
      path,
      areaPath: `${path} L${PLOT_W},${zeroY.toFixed(1)} L0,${zeroY.toFixed(1)} Z`,
      end: { x: PLOT_W, y: yOf(values[values.length - 1]) },
    }
  }

  const bars: ChartBar[] =
    kind === 'bar'
      ? points.map((point, index) => {
          const positive = point.value >= 0
          const height = Math.max(Math.abs(yOf(point.value) - zeroY), BAR_MIN_H)
          return {
            x: xOf(index) - barW / 2,
            // Measured back off the baseline rather than from the value's own
            // y, so a bar held open by BAR_MIN_H still STANDS on break-even
            // instead of straddling it — a flat day must not look like a loss.
            y: positive ? zeroY - height : zeroY,
            width: barW,
            height,
            positive,
          }
        })
      : []

  const label = mode === 'monthly' ? fmtShortMonth : fmtShortDate

  return {
    kind,
    line,
    bars,
    ticks: [...ticks].reverse().map((value) => ({
      value,
      // Precision comes from the step, so every tick on one axis shows the
      // same number of decimals. The zero tick is a reference, not a gain —
      // it carries no sign.
      label: value === 0 ? `${(0).toFixed(tickDp)}%` : fmtSignedPct(value, tickDp),
      topPct: (yOf(value) / VB_H) * 100,
    })),
    zeroY,
    baselineLabel: kind === 'bar' ? null : 'Capital invested',
    labels: sampleEvenly(points, MAX_X_LABELS).map(({ item, index }) => ({
      key: item.date,
      text: label(item.date),
      leftPct: ((X0 + xOf(index)) / VB_W) * 100,
    })),
    // Same x as the labels, so the readout lines up with the period it names.
    marks: points.map((point, index) => ({
      xFrac: (X0 + xOf(index)) / VB_W,
      yFrac: yOf(point.value) / VB_H,
      date: point.date,
      value: point.value,
      trades: point.trades,
    })),
  }
}

/** Nearest mark to a horizontal position (0..1 of the plot box), or null. */
export function nearestMark(marks: ChartMark[], xFrac: number): number | null {
  let best: number | null = null
  let bestGap = Infinity
  marks.forEach((mark, i) => {
    const gap = Math.abs(mark.xFrac - xFrac)
    if (gap < bestGap) {
      bestGap = gap
      best = i
    }
  })
  return best
}
