import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { ArrowLeftRight, ChevronRight, LineChart, MoreVertical, X } from 'lucide-react'
import {
  fmtMediumDate,
  fmtMoney,
  fmtNum,
  fmtShortDate,
  fmtSignedMoney,
  fmtSignedPct,
} from '../../lib/format'
import PnlBreakdown from '../ui/PnlBreakdown'
import CardHeader from './CardHeader'
import OpenDateInput from '../ui/OpenDateInput'
import DateOrderNote from '../ui/DateOrderNote'
import RangePresetMenu from './RangePresetMenu'
import TransferSegmentsModal from './TransferSegmentsModal'
import PeriodReturnModal from './PeriodReturnModal'
import Sheen, { Shimmer } from '../ui/Sheen'
import { useTween } from '../../hooks/useTween'
import {
  quickPresets,
  transferSegments,
  type RangePreset,
} from '../../lib/rangePresets'
import { periodReturnOnBasis } from '../../lib/periodReturn'
import {
  bucketize,
  dayEntries,
  firstActiveDay,
  rangeFigures,
  todayIso,
  transfersInWindow,
  type ChartPeriod,
  type DayEntry,
  type PnlBucket,
} from '../../lib/analyticsFigures'
import { fmtAxisMoney, niceTicks, symmetricTicks } from '../../lib/chartTicks'
import { basisLabel, otherBasisTitle } from '../../lib/feeBasis'
import { useFeeBasis } from '../../context/FeeBasisContext'
import type { DailyReturn } from '../../types/analytics'

type Tab = 'cumulative' | 'daily' | 'capital' | 'range'
type Period = ChartPeriod

const PERIODS: Period[] = ['Daily', 'Weekly', 'Monthly', 'All Time']

const RANGE_DATE_INPUT =
  'h-[42px] border border-border rounded-nav bg-surface2 text-text px-3 font-mono text-[13px] [color-scheme:dark] [[data-theme=light]_&]:[color-scheme:light]'

/** How many trailing BARS the Daily P&L tab draws ('All Time' keeps
 *  everything). Bars only: the cumulative line takes every day in view, and
 *  a capped bar chart says so under it. */
const PERIOD_LIMIT: Record<Period, number> = {
  Daily: 30,
  Weekly: 26,
  Monthly: Infinity,
  'All Time': Infinity,
}

const W = 600
const H = 240
const PAD_TOP = 26
const PAD_BOTTOM = 16

/** A value-axis tick: the value and its height in the 0..H viewBox. */
interface Tick {
  v: number
  y: number
}

/**
 * The value axis beside a chart (2026-12-09): round-number money labels at
 * the tick heights, so a level can be read without hovering. An HTML column
 * rather than SVG text, because the plot stretches (`preserveAspectRatio
 * none`) and would squash the letters. `data-axis`: layout, not figures.
 */
function ValueAxis({ ticks, step }: { ticks: Tick[]; step: number }) {
  return (
    <div data-axis="" className="relative w-[46px] flex-none h-[240px] max-[640px]:h-[200px]">
      {ticks.map((t) => (
        <span
          key={t.v}
          className="absolute right-0 -translate-y-1/2 font-mono text-[10.5px] text-muted whitespace-nowrap"
          style={{ top: `${(t.y / H) * 100}%` }}
        >
          {fmtAxisMoney(t.v, step)}
        </span>
      ))}
    </div>
  )
}

/** A hairline across the plot at every tick but zero (zero has its own line). */
function TickLines({ ticks }: { ticks: Tick[] }) {
  return (
    <g stroke="var(--hair)" strokeWidth="1">
      {ticks
        .filter((t) => t.v !== 0)
        .map((t) => (
          <line key={t.v} x1="0" y1={t.y} x2={W} y2={t.y} />
        ))}
    </g>
  )
}

/** The date row under a chart, indented past the value axis so each date
 *  sits under its part of the plot. */
const X_LABELS = 'font-mono flex text-[10.5px] text-muted mt-1.5 ml-[54px] [&>span]:flex-1 [&>span]:text-center'

type Bucket = PnlBucket

/** One day's figures, before and after fees. */
type Entry = DayEntry

/** A hoverable point: where it sits (fractions of the plot box) and what to say. */
interface Mark {
  xFrac: number
  yFrac: number
  label: string
  /** Cumulative level before / after fees (cumulative tab). */
  cum: number
  cumNet: number
  /** The bucket's own P&L before / after fees; null on the seed point. */
  pnl: number | null
  pnlNet: number | null
  /** Capital tab only: the day's net transfer and the running total after it. */
  delta?: number
  total?: number
}

/** One bar per transfer day, built from the transfer days alone. */
interface CapitalView {
  bars: { x: number; w: number; y: number; h: number; deposit: boolean }[]
  zeroY: number
  ticks: Tick[]
  step: number
  marks: Mark[]
  labels: string[]
  deposits: number
  withdrawals: number
  net: number
}

function bucketLabel(key: string, period: Period): string {
  if (period === 'Monthly') {
    return new Date(`${key}-01T00:00:00`).toLocaleDateString('en-US', {
      month: 'short',
    })
  }
  return fmtShortDate(key)
}

/** Evenly sample up to `count` axis labels from the buckets. */
function axisLabels(buckets: Bucket[], period: Period, count = 6): string[] {
  const n = Math.min(count, buckets.length)
  const labels: string[] = []
  for (let i = 0; i < n; i++) {
    const idx = Math.round((i * (buckets.length - 1)) / Math.max(1, n - 1))
    labels.push(bucketLabel(buckets[idx].key, period))
  }
  return labels
}

interface PerformanceChartCardProps {
  /** Realized P&L per day keyed by 'YYYY-MM-DD', ascending — before fees… */
  dailyPnl: Record<string, number>
  /** …and after, same keys. */
  dailyPnlNet: Record<string, number>
  /** Capital traded on per day — the period return's denominator. */
  dailyCapital: Record<string, number>
  /** Net transfer per day, signed; only days that moved money. */
  dailyFlows: Record<string, number>
  /** Balance each walked day closed on; absent on an older API. */
  dailyBalance?: Record<string, number>
  /** Estimated fees on pre-cutoff trades, per day — already inside
   *  `dailyBalance`; absent on an older API. */
  dailyUnrecordedFees?: Record<string, number>
  /** Capital held before any recorded transfer; absent on an older API. */
  initialDeposit?: number
  /** The SAVED per-day % (the calendar's figure) the Period Return adds up;
   *  absent on an older API, which then falls back to the same formula. */
  dailyReturns?: Record<string, DailyReturn>
  /** With a chip on: the selected trades' daily % from the API (each trade
   *  over the balance it was sized on). */
  dailyPctFiltered?: Record<string, { pct: number | null; pct_gross: number | null }>
  /** A ticker/strategy chip is active — saved days hold every trade, so the
   *  filtered trades are measured instead. */
  filtered?: boolean
  /** The payload is being refetched (a filter change) — tiles shimmer. */
  refreshing?: boolean
  /** Kept for an older API's Date Range fallback only — never a chart level. */
  baseline: number
  /** The exchange's balance now (`current_capital`): the Date Range card's
   *  balance for a range that ends today. Absent = the walk's own figure. */
  currentCapital?: number
  /** Set when some of the days carry no fee on record. */
  feesSince: string | null
  /** The PAGE's date filter ('YYYY-MM-DD', '' = open-ended)… */
  from: string
  to: string
  /** The two date boxes exactly as typed: From may be later than To there. */
  typedDates: { from: string; to: string }
  /** …and the way to change it: the Date Range tab's dates ARE the page's. */
  onRangeChange: (from: string, to: string) => void
}

/** "Performance Analytics" — cumulative / daily P&L charts plus a date-range
 *  summary, with a time-period filter menu. Drawn on the basis the "Profit
 *  shown" switch picks (after fees by default); hovering a point reads out
 *  the other basis beside it.
 *
 *  The Date Range tab has no dates of its own (2026-12-02, Dima: "when I
 *  filter dates the data below is not changing"). It used to keep a private
 *  From / To, so picking dates there moved its three tiles and nothing else
 *  on the page. It now shows and sets the page's date filter: a date, a
 *  quick range or a stretch between transfers narrows every card, and the
 *  filter panel's dates show here. Empty = the account's first day / today. */
export default function PerformanceChartCard({
  dailyPnl,
  dailyPnlNet,
  dailyCapital,
  dailyFlows,
  dailyBalance,
  dailyUnrecordedFees,
  initialDeposit,
  dailyReturns,
  dailyPctFiltered,
  filtered = false,
  refreshing = false,
  baseline,
  currentCapital,
  feesSince,
  from,
  to,
  typedDates,
  onRangeChange,
}: PerformanceChartCardProps) {
  const [tab, setTab] = useState<Tab>('cumulative')
  const [period, setPeriod] = useState<Period>('Daily')
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  // The ⋮ menu closes on a click outside it or on Escape (2026-12-09), like
  // the quick-range menu; until then it stayed open until an option was picked.
  useEffect(() => {
    if (!menuOpen) return
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const plotRef = useRef<HTMLDivElement>(null)
  const { basis, afterFees, label } = useFeeBasis()
  const otherLabel = basisLabel(afterFees ? 'gross' : 'net')

  // [date, before fees, after fees] — the range figures read both.
  const entries = useMemo(() => dayEntries(dailyPnl, dailyPnlNet), [dailyPnl, dailyPnlNet])
  // The charts' copy: [date, basis in view, the other basis]. Everything the
  // charts call `pnl` is then the figure drawn, `pnlNet` the hover's twin.
  const chartEntries = useMemo(
    () =>
      afterFees
        ? entries.map(([date, gross, net]): Entry => [date, net, gross])
        : entries,
    [entries, afterFees],
  )

  // The account's first day with a trade or a transfer. Read off the
  // all-time series (`daily_capital`, `daily_flows`), never `dailyPnl` alone,
  // which the page's own date filter has already narrowed.
  const firstDay = useMemo(
    () => firstActiveDay(entries, dailyCapital, dailyFlows),
    [entries, dailyCapital, dailyFlows],
  )
  // The window the Date Range tab measures: the page's filter, an open end
  // reading as the first day / today.
  const today = todayIso()
  const fromDate = from || firstDay || today
  const toDate = to || today

  const view = useMemo(() => {
    const all = bucketize(chartEntries, period)
    // Bars keep the trailing PERIOD_LIMIT buckets; the line keeps them all.
    const windowed = all.slice(Math.max(0, all.length - PERIOD_LIMIT[period]))
    const hidden = all.length - windowed.length

    // ----- cumulative P&L from $0 (basis in view drawn; the other carried) -----
    // Profit since the first day in view, nothing else (2026-12-05). It was
    // drawn on top of "Deposit amount" = deposits − withdrawals EVER, so the
    // master's May started at $7,877 when the account held ~$1,000, and June
    // picked on its own still started there. A level that ignores later
    // transfers is never a real balance; starting at $0 reads exactly as
    // "what trading made", with the dashed line at break-even.
    let acc = 0
    let accNet = 0
    const series = [0, ...all.map((b) => (acc += b.pnl))]
    const seriesNet = [0, ...all.map((b) => (accNet += b.pnlNet))]
    if (series.length === 1) {
      series.push(0) // flat line when no data
      seriesNet.push(0)
    }
    // The scale runs between round ticks around the curve, 0 always on it.
    const cumAxis = niceTicks(Math.min(0, ...series), Math.max(0, ...series), 4)
    const min = cumAxis.min
    const max = cumAxis.max
    const yCum = (v: number) =>
      H - PAD_BOTTOM - ((v - min) / (max - min)) * (H - PAD_TOP - PAD_BOTTOM)
    const step = W / Math.max(1, series.length - 1)
    const points = series.map(
      (v, i) => `${(i * step).toFixed(1)},${yCum(v).toFixed(1)}`,
    )
    const cumulative = {
      line: `M${points.join(' L')}`,
      area: `M${points.join(' L')} L${W},${H} L0,${H} Z`,
      baselineY: yCum(0),
      ticks: cumAxis.ticks.map((v): Tick => ({ v, y: yCum(v) })),
      step: cumAxis.step,
    }
    const cumMarks: Mark[] =
      all.length === 0
        ? []
        : series.map((v, i) => ({
            xFrac: (i * step) / W,
            yFrac: yCum(v) / H,
            label: i === 0 ? 'Start' : bucketLabel(all[i - 1].key, period),
            cum: v,
            cumNet: seriesNet[i],
            pnl: i === 0 ? null : all[i - 1].pnl,
            pnlNet: i === 0 ? null : all[i - 1].pnlNet,
          }))

    // ----- daily (per-bucket P&L) BARS, zero at the centre -----
    // The scale is symmetric (±the largest absolute move) rather than
    // min..max, so the zero line sits exactly halfway and a bar's direction
    // is readable on its own: up is a green profit, down is a red loss. A
    // min..max scale would put zero wherever the data happened to land and
    // draw an all-winning month as if half of it had lost.
    let bars: { x: number; w: number; y: number; h: number; pos: boolean }[] = []
    let dailyMarks: Mark[] = []
    let dailyTicks: Tick[] = []
    let dailyStep = 1
    const top = PAD_TOP
    const bottom = H - PAD_BOTTOM
    const zeroY = (top + bottom) / 2
    if (windowed.length > 0) {
      // ±a round number at or above the largest move, so the ticks are
      // round and zero stays exactly in the middle.
      const dailyAxis = symmetricTicks(Math.max(...windowed.map((b) => Math.abs(b.pnl))), 4)
      const bound = dailyAxis.max
      const half = (bottom - top) / 2
      const yOf = (v: number) => zeroY - (v / bound) * half
      dailyTicks = dailyAxis.ticks.map((v) => ({ v, y: yOf(v) }))
      dailyStep = dailyAxis.step
      const slot = W / windowed.length
      const barW = Math.max(2, Math.min(16, slot * 0.6))
      bars = windowed.map((b, i) => {
        const y = yOf(b.pnl)
        return {
          x: i * slot + (slot - barW) / 2,
          w: barW,
          y: Math.min(y, zeroY),
          // 1px floor so a flat day is still a visible tick on the axis
          // rather than a gap that reads as a day with no trades.
          h: Math.max(1, Math.abs(zeroY - y)),
          pos: b.pnl >= 0,
        }
      })
      dailyMarks = windowed.map((b, i) => ({
        xFrac: (i * slot + slot / 2) / W,
        yFrac: yOf(b.pnl) / H,
        label: bucketLabel(b.key, period),
        cum: series[hidden + i + 1],
        cumNet: seriesNet[hidden + i + 1],
        pnl: b.pnl,
        pnlNet: b.pnlNet,
      }))
    }

    return {
      cumulative,
      cumMarks,
      bars,
      zeroY,
      dailyMarks,
      dailyTicks,
      dailyStep,
      cumLabels: axisLabels(all, period),
      labels: axisLabels(windowed, period),
      /** Buckets in view the bars leave out, and how many there are in all. */
      hidden,
      total: all.length,
      firstKey: all[0]?.key ?? null,
    }
  }, [chartEntries, period])

  /**
   * Money in and out: one BAR per transfer day, deposits up in green,
   * withdrawals down in red, each as tall as the amount that moved that day.
   * The running total is in the hover readout and the net in the legend.
   *
   * Its own chart rather than a series on the P&L views, and that is the
   * point: the equity curves answer "what did trading do", so a withdrawal
   * must never be able to draw itself as a crash on them. Here a withdrawal
   * IS the subject, and reads as exactly what it was.
   *
   * One slot per transfer day (like the Daily P&L bars), not real time:
   * transfers cluster, and on a time axis two a day apart would draw as one.
   * The zero line sits where the data puts it (largest deposit above, largest
   * withdrawal below), so an account that only ever deposited uses the whole
   * height instead of leaving the lower half empty.
   *
   * Only the transfers inside the page's dates (2026-12-05): it drew every
   * transfer ever whatever the dates said, under a card that says "every
   * card follows them". The hover's balance is the account's balance at the
   * end of that day (the walk), not a running sum of transfers.
   */
  const capital: CapitalView = useMemo(() => {
    const { flows, deposits, withdrawals, net } = transfersInWindow(dailyFlows, fromDate, toDate)
    const empty: CapitalView = {
      bars: [], zeroY: 0, ticks: [], step: 1, marks: [], labels: [],
      deposits: 0, withdrawals: 0, net: 0,
    }
    if (flows.length === 0) return empty

    const totals = flows.map(([date, amount]) => ({ date, amount, total: dailyBalance?.[date] ?? null }))
    const up = Math.max(0, ...flows.map(([, a]) => a))
    const down = Math.max(0, ...flows.map(([, a]) => -a))
    const top = PAD_TOP
    const bottom = H - PAD_BOTTOM
    // Round ticks from the largest withdrawal to the largest deposit.
    const axis = niceTicks(-down, up, 4)
    const scale = (bottom - top) / Math.max(1e-9, axis.max - axis.min)
    const zeroY = top + axis.max * scale
    const yOf = (v: number) => zeroY - v * scale
    const slot = W / flows.length
    const barW = Math.max(2, Math.min(28, slot * 0.6))

    return {
      bars: totals.map((t, i) => {
        const y = yOf(t.amount)
        return {
          x: i * slot + (slot - barW) / 2,
          w: barW,
          y: Math.min(y, zeroY),
          h: Math.max(1, Math.abs(zeroY - y)),
          deposit: t.amount > 0,
        }
      }),
      zeroY,
      ticks: axis.ticks.map((v): Tick => ({ v, y: yOf(v) })),
      step: axis.step,
      marks: totals.map((t, i) => ({
        xFrac: (i * slot + slot / 2) / W,
        yFrac: yOf(t.amount) / H,
        label: fmtMediumDate(t.date),
        cum: t.total ?? 0,
        cumNet: t.total ?? 0,
        pnl: null,
        pnlNet: null,
        delta: t.amount,
        total: t.total ?? undefined,
      })),
      labels: axisLabels(
        flows.map(([key, a]) => ({ key, pnl: a, pnlNet: a })),
        'Daily',
      ),
      deposits,
      withdrawals,
      net,
    }
  }, [dailyFlows, dailyBalance, fromDate, toDate])

  /** The window's figures (`lib/analyticsFigures` rangeFigures: realized
   *  P&L, the balances, transfers, unrecorded fees and the Period Return). */
  const range = useMemo(
    () =>
      rangeFigures({
        entries,
        fromDate,
        toDate,
        today,
        dailyReturns,
        dailyCapital,
        filtered,
        dailyPctFiltered,
        dailyFlows,
        dailyBalance,
        dailyUnrecordedFees,
        initialDeposit,
        currentCapital,
        baseline,
      }),
    [
      entries,
      fromDate,
      toDate,
      baseline,
      dailyCapital,
      dailyReturns,
      dailyPctFiltered,
      filtered,
      dailyFlows,
      dailyBalance,
      dailyUnrecordedFees,
      initialDeposit,
      currentCapital,
      today,
    ],
  )

  // Display-only glides: a new range makes each figure travel to its value.
  const endBalanceShown = useTween(range.endBalance)
  // The two tiles lead on the switch's basis; the other is in their hover.
  const realizedLead = afterFees ? range.realizedNet : range.realized
  const periodShown = periodReturnOnBasis(range.period, basis)
  const realizedShown = useTween(realizedLead)
  const returnShown = useTween(periodShown.added ?? 0)
  const [returnOpen, setReturnOpen] = useState(false)
  // Re-keys the tiles' light sweep, so it replays on every range change.
  const sheenKey = `${fromDate}|${toDate}|${filtered ? 1 : 0}`

  const presets = useMemo(
    () => ({
      quick: quickPresets(firstDay, today),
      // firstDay is a trade day whenever it comes before the first transfer,
      // which is the only case the "Before …" stretch is offered for.
      segments: transferSegments(dailyFlows, firstDay, today, fmtShortDate, fmtSignedMoney),
    }),
    [dailyFlows, firstDay, today],
  )

  // Every shortcut sets the PAGE's dates. "All time" clears them rather than
  // pinning today's date, so the view stays open-ended tomorrow.
  const applyPreset = (p: RangePreset) => {
    if (p.id === 'all') onRangeChange('', '')
    else onRangeChange(p.from, p.to)
  }
  const isActive = (p: RangePreset) => p.from === fromDate && p.to === toDate
  const activeSegment = presets.segments.find(isActive)
  const [segmentsOpen, setSegmentsOpen] = useState(false)

  const marks =
    tab === 'cumulative'
      ? view.cumMarks
      : tab === 'daily'
        ? view.dailyMarks
        : tab === 'capital'
          ? capital.marks
          : []
  const hovered = hoverIdx !== null ? (marks[hoverIdx] ?? null) : null

  /** Snap to the nearest plotted bucket horizontally — the readout only ever
   *  quotes figures that actually happened. */
  const trackPointer = (e: PointerEvent<HTMLDivElement>) => {
    const rect = plotRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0 || marks.length === 0) return
    const ratio = (e.clientX - rect.left) / rect.width
    let best = 0
    let bestGap = Infinity
    for (let i = 0; i < marks.length; i++) {
      const gap = Math.abs(marks[i].xFrac - ratio)
      if (gap < bestGap) {
        bestGap = gap
        best = i
      }
    }
    setHoverIdx(best)
  }

  /** The crosshair + readout shared by the two chart tabs. */
  const readout = hovered && (
    <>
      <span
        className="pointer-events-none absolute inset-y-0 w-px bg-[var(--accent)] opacity-40"
        style={{ left: `${hovered.xFrac * 100}%` }}
      />
      <span
        className="pointer-events-none absolute h-[10px] w-[10px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-accent shadow-[0_0_0_4px_var(--glow)]"
        style={{ left: `${hovered.xFrac * 100}%`, top: `${hovered.yFrac * 100}%` }}
      />
      <div
        className="pointer-events-none absolute top-2 z-10 rounded-card border border-border bg-surface2/97 px-3 py-2 backdrop-blur-sm"
        style={{
          left: `${hovered.xFrac * 100}%`,
          transform: `translateX(${
            hovered.xFrac > 0.7 ? 'calc(-100% - 12px)' : hovered.xFrac < 0.3 ? '12px' : '-50%'
          })`,
        }}
      >
        <div className="font-mono text-[10.5px] tracking-[0.4px] text-faint whitespace-nowrap">
          {hovered.label}
        </div>
        {tab === 'capital' ? (
          <>
            <div
              className={`font-mono text-[15px] font-extrabold whitespace-nowrap ${
                (hovered.delta ?? 0) < 0 ? 'text-red' : 'text-green'
              }`}
            >
              {fmtSignedMoney(hovered.delta ?? 0)}
              <span className="ml-1.5 text-[10.5px] font-semibold text-faint">
                {(hovered.delta ?? 0) < 0 ? 'withdrawn' : 'deposited'}
              </span>
            </div>
            {hovered.total !== undefined && (
              <div className="font-mono text-[11px] text-muted whitespace-nowrap">
                ${fmtNum(hovered.total)} balance at the end of the day
              </div>
            )}
          </>
        ) : tab === 'cumulative' ? (
          <>
            <div className="font-mono text-[15px] font-extrabold whitespace-nowrap">
              {/* A profit to date is signed: "$" + the number printed "$-12.50". */}
              {fmtSignedMoney(hovered.cum)}
              <span className="ml-1.5 text-[10.5px] font-semibold text-faint">{label}</span>
            </div>
            <div className="font-mono text-[11px] text-muted whitespace-nowrap">
              {fmtSignedMoney(hovered.cumNet)} {otherLabel}
            </div>
          </>
        ) : (
          <>
            <div
              className={`font-mono text-[15px] font-extrabold whitespace-nowrap ${
                (hovered.pnl ?? 0) < 0 ? 'text-red' : 'text-green'
              }`}
            >
              {fmtSignedMoney(hovered.pnl ?? 0)}
              <span className="ml-1.5 text-[10.5px] font-semibold text-faint">{label}</span>
            </div>
            <div className="font-mono text-[11px] text-muted whitespace-nowrap">
              {fmtSignedMoney(hovered.pnlNet ?? 0)} {otherLabel}
            </div>
          </>
        )}
        {hovered.pnl !== null && hovered.pnlNet !== null && tab === 'cumulative' && (
          <div className="mt-1 border-t border-hair pt-1 font-mono text-[10.5px] text-faint whitespace-nowrap">
            {/* "All Time" draws one point per DAY, like Daily. */}
            {period === 'Weekly' ? 'Week' : period === 'Monthly' ? 'Month' : 'Day'}:{' '}
            {fmtSignedMoney(hovered.pnl)} {afterFees ? 'after' : 'before'} ·{' '}
            {fmtSignedMoney(hovered.pnlNet)} {afterFees ? 'before' : 'after'}
          </div>
        )}
      </div>
    </>
  )

  return (
    <section
      className="rounded-card p-card border border-border bg-surface"
      data-aos="fade-up"
      data-aos-delay="250"
    >
      <CardHeader
        icon={LineChart}
        title="Performance Analytics"
        subtitle={`Profit and loss tracking · ${label} · ${period}`}
        nowrap
        actions={
          tab !== 'range' && (
            <div ref={menuRef} className="relative flex-none">
              <button
                type="button"
                className="w-9 h-9 rounded-[9px] border border-border bg-surface text-muted flex items-center justify-center cursor-pointer hover:text-text"
                aria-label="Time period filter"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                onClick={() => setMenuOpen((o) => !o)}
              >
                <MoreVertical size={15} />
              </button>
              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-[calc(100%+6px)] w-[140px] bg-surface border border-border rounded-row p-[5px] z-30 shadow-[0_12px_32px_rgba(0,0,0,0.25)] flex flex-col gap-0.5"
                >
                  {PERIODS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      role="menuitemradio"
                      aria-checked={period === p}
                      className={`text-left border-none bg-transparent text-[12.5px] py-2.5 px-2.5 rounded-btn cursor-pointer font-body ${period === p ? 'bg-accent-soft text-accent font-bold' : 'text-muted font-semibold hover:bg-surface2 hover:text-text'}`}
                      onClick={() => {
                        setPeriod(p)
                        setMenuOpen(false)
                      }}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        }
      />

      <div className="mb-stack flex flex-wrap items-center justify-between gap-2.5">
      {/* Four tabs do not fit a phone in one row (Date Range was clipped off
          the edge) — there they sit as a 2×2 grid. */}
      <div className="self-start inline-flex gap-[3px] bg-surface2 border border-hair rounded-seg p-1 max-[640px]:grid max-[640px]:w-full max-[640px]:grid-cols-2">
        {(
          [
            ['cumulative', 'Cumulative P&L'],
            ['daily', 'Daily P&L'],
            ['capital', 'Deposits & Withdrawals'],
            ['range', 'Date Range'],
          ] as [Tab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`font-body py-[7px] px-[13px] text-[12.5px] rounded-btn border whitespace-nowrap transition-colors ${tab === key ? 'bg-surface border-border text-text font-bold' : 'border-transparent bg-transparent text-muted font-semibold'}`}
            onClick={() => {
              setTab(key)
              setHoverIdx(null)
            }}
          >
            {key === 'capital' ? (
              <>
                <span className="max-[640px]:hidden">{label}</span>
                <span className="hidden max-[640px]:inline">Transfers</span>
              </>
            ) : (
              label
            )}
          </button>
        ))}
      </div>
        {/* Range shortcuts live on the tab row, not above the dates, so the
            Date Range view stays two inputs and three figures. */}
        {tab === 'range' && (
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {presets.segments.length > 0 && (
              <button
                type="button"
                onClick={() => setSegmentsOpen(true)}
                className={`inline-flex h-[34px] items-center gap-1.5 rounded-btn border px-3 text-[12.5px] font-bold font-body cursor-pointer transition-colors ${
                  activeSegment
                    ? 'border-accent-line bg-accent-soft text-accent'
                    : 'border-border bg-surface2 text-muted hover:text-text hover:border-accent-line'
                }`}
              >
                <ArrowLeftRight size={14} />
                {activeSegment ? activeSegment.label : 'Between transfers'}
              </button>
            )}
            <RangePresetMenu
              presets={presets.quick}
              activeId={presets.quick.find(isActive)?.id ?? null}
              onPick={applyPreset}
            />
            {(typedDates.from !== '' || typedDates.to !== '') && (
              <button
                type="button"
                aria-label="Clear the date range"
                title="Back to all time (clears the page's dates)"
                onClick={() => onRangeChange('', '')}
                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-btn border border-border bg-surface2 text-muted cursor-pointer transition-colors hover:text-text hover:border-accent-line"
              >
                <X size={15} />
              </button>
            )}
          </div>
        )}
      </div>

      <TransferSegmentsModal
        open={segmentsOpen}
        segments={presets.segments}
        activeId={activeSegment?.id ?? null}
        onPick={(p) => {
          applyPreset(p)
          setSegmentsOpen(false)
        }}
        onClose={() => setSegmentsOpen(false)}
      />

      {tab === 'cumulative' && (
        <div className="animate-[fadeup_0.35s_ease-out]">
          <div className="flex gap-2">
          <ValueAxis ticks={view.cumulative.ticks} step={view.cumulative.step} />
          <div
            ref={plotRef}
            className="relative touch-pan-y flex-1 min-w-0"
            onPointerMove={trackPointer}
            onPointerLeave={() => setHoverIdx(null)}
          >
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="w-full h-[240px] block max-[640px]:h-[200px]"
          >
            <defs>
              <linearGradient id="pchartFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity=".3" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <TickLines ticks={view.cumulative.ticks} />
            <path d={view.cumulative.area} fill="url(#pchartFill)" />
            <path
              d={view.cumulative.line}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <line
              x1="0"
              y1={view.cumulative.baselineY}
              x2={W}
              y2={view.cumulative.baselineY}
              stroke="var(--muted)"
              strokeWidth="1.2"
              strokeDasharray="5 4"
            />
          </svg>
          {readout}
          </div>
          </div>
          <div className={X_LABELS}>
            {view.cumLabels.map((m, i) => (
              <span key={`${m}-${i}`}>{m}</span>
            ))}
          </div>
          <div className="font-mono text-[11.5px] text-faint tracking-[0.4px] mt-2">
            {view.firstKey
              ? `Profit since ${fmtMediumDate(view.firstKey.length === 7 ? `${view.firstKey}-01` : view.firstKey)} · dashed line = $0`
              : 'No closed trades in this view'}
          </div>
        </div>
      )}

      {tab === 'daily' && (
        <div className="animate-[fadeup_0.35s_ease-out]">
          <div className="flex gap-2">
          <ValueAxis ticks={view.dailyTicks} step={view.dailyStep} />
          <div
            ref={plotRef}
            className="relative touch-pan-y flex-1 min-w-0"
            onPointerMove={trackPointer}
            onPointerLeave={() => setHoverIdx(null)}
          >
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="w-full h-[240px] block max-[640px]:h-[200px]"
          >
            <TickLines ticks={view.dailyTicks} />
            {view.bars.map((b, i) => (
              <rect
                key={i}
                x={b.x}
                y={b.y}
                width={b.w}
                height={b.h}
                rx={Math.min(2, b.w / 2)}
                fill={b.pos ? 'var(--green)' : 'var(--red)'}
                opacity=".9"
              />
            ))}
            {/* Drawn last so it reads on top of the bars that cross it. */}
            <line
              x1="0"
              y1={view.zeroY}
              x2={W}
              y2={view.zeroY}
              stroke="var(--muted)"
              strokeWidth="1.2"
            />
          </svg>
          {readout}
          </div>
          </div>
          <div className={X_LABELS}>
            {view.labels.map((m, i) => (
              <span key={`${m}-${i}`}>{m}</span>
            ))}
          </div>
          <div className="flex flex-wrap gap-x-stack gap-y-1 mt-2 text-[11.5px] font-semibold text-muted [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1.5">
            <span>
              <i className="w-2 h-2 rounded-full inline-block bg-green" /> Winning
              day
            </span>
            <span>
              <i className="w-2 h-2 rounded-full inline-block bg-red" /> Losing day
            </span>
            {/* The bars stop at the last PERIOD_LIMIT buckets — say so, or a
                30-day chart reads as the whole history (2026-12-05). */}
            {view.hidden > 0 && (
              <span className="ml-auto font-mono text-[11.5px] text-faint">
                Last {view.total - view.hidden} of {view.total}{' '}
                {period === 'Weekly' ? 'weeks' : 'days'} · ⋮ All Time shows every day
              </span>
            )}
          </div>
        </div>
      )}

      {tab === 'capital' && (
        <div className="animate-[fadeup_0.35s_ease-out]">
          {capital.bars.length === 0 ? (
            <p className="text-[13px] text-muted py-10 text-center">
              {from !== '' || to !== ''
                ? 'No deposits or withdrawals in these dates.'
                : 'No deposits or withdrawals on record for the accounts in scope.'}
            </p>
          ) : (
            <>
              <div className="flex gap-2">
              <ValueAxis ticks={capital.ticks} step={capital.step} />
              <div
                ref={plotRef}
                className="relative touch-pan-y flex-1 min-w-0"
                onPointerMove={trackPointer}
                onPointerLeave={() => setHoverIdx(null)}
              >
                <svg
                  viewBox={`0 0 ${W} ${H}`}
                  preserveAspectRatio="none"
                  className="w-full h-[240px] block max-[640px]:h-[200px]"
                >
                  <TickLines ticks={capital.ticks} />
                  {capital.bars.map((b, i) => (
                    <rect
                      key={i}
                      x={b.x}
                      y={b.y}
                      width={b.w}
                      height={b.h}
                      rx={Math.min(2, b.w / 2)}
                      fill={b.deposit ? 'var(--green)' : 'var(--red)'}
                      opacity=".9"
                    />
                  ))}
                  <line
                    x1="0"
                    y1={capital.zeroY}
                    x2={W}
                    y2={capital.zeroY}
                    stroke="var(--muted)"
                    strokeWidth="1.2"
                  />
                </svg>
                {readout}
              </div>
              </div>
              <div className={X_LABELS}>
                {capital.labels.map((m, i) => (
                  <span key={`${m}-${i}`}>{m}</span>
                ))}
              </div>
              <div className="flex gap-stack mt-2 text-[11.5px] font-semibold text-muted [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1.5 flex-wrap">
                <span>
                  <i className="w-2 h-2 rounded-full inline-block bg-green" /> Deposit ·{' '}
                  {fmtMoney(capital.deposits)}
                </span>
                <span>
                  <i className="w-2 h-2 rounded-full inline-block bg-red" /> Withdrawal ·{' '}
                  {fmtMoney(capital.withdrawals)}
                </span>
                <span className="ml-auto font-mono text-text">
                  Net {fmtSignedMoney(capital.net)}
                </span>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'range' && (
        <div className="flex flex-col gap-3.5 animate-[fadeup_0.35s_ease-out]">
          <div className="grid grid-cols-2 gap-3 max-[640px]:grid-cols-1">
            <label className="flex flex-col gap-1.5">
              <span className="text-[10.5px] font-extrabold tracking-[0.5px] text-faint uppercase">
                From date
              </span>
              <OpenDateInput
                value={typedDates.from}
                max={typedDates.to || undefined}
                onChange={(next) => onRangeChange(next, typedDates.to)}
                emptyLabel={firstDay ? `From the start (${fmtMediumDate(firstDay)})` : 'From the start'}
                className={RANGE_DATE_INPUT}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[10.5px] font-extrabold tracking-[0.5px] text-faint uppercase">
                To date
              </span>
              <OpenDateInput
                value={typedDates.to}
                min={typedDates.from || undefined}
                onChange={(next) => onRangeChange(typedDates.from, next)}
                emptyLabel="Up to today"
                className={RANGE_DATE_INPUT}
              />
            </label>
          </div>
          <DateOrderNote from={typedDates.from} to={typedDates.to} className="-mt-1.5" />
          {/* Say it once, plainly: these are the page's dates. */}
          <p className="-mt-1.5 text-[11.5px] text-muted">
            These dates filter the whole page — every card follows them.
          </p>

          <div className="relative overflow-hidden border border-accent-line bg-[linear-gradient(160deg,var(--accentSoft),var(--surface))] rounded-rail py-[18px] px-5 animate-[fadeup_0.4s_ease-out_both]">
            <Sheen key={sheenKey} />
            {refreshing && <Shimmer />}
            <span className="text-[10.5px] font-extrabold tracking-[0.5px] text-faint uppercase">
              Balance on {fmtMediumDate(toDate)}
            </span>
            <div className="font-mono text-[30px] font-extrabold tracking-[-0.6px] mt-1.5 tabular-nums">
              {fmtMoney(endBalanceShown)}
            </div>
            {/* The balance reconciled: where the range started and the money
                moved in or out inside it. What trading did is the Total
                Realized Gains tile below (after fees) — printing it here too
                was a second, differently-labelled copy of the same figure.
                Only with the API's balance walk — without it the start is
                unknown. */}
            {range.startBalance !== null && (
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 font-mono text-[12px] text-muted">
                <span>
                  Start {fmtMoney(range.startBalance)}
                </span>
                <span>
                  Transfers{' '}
                  <span
                    className={
                      range.flowsInRange > 0
                        ? 'text-green'
                        : range.flowsInRange < 0
                          ? 'text-red'
                          : ''
                    }
                  >
                    {fmtSignedMoney(range.flowsInRange)}
                  </span>
                </span>
                {range.unrecordedFees >= 0.005 && (
                  <span title="Trades closed before exchange fees were recorded keep their fee-free P&L. The exchange still charged a fee on them, so an estimate is taken off the balance here.">
                    Est. fees{feesSince ? ` before ${fmtShortDate(feesSince)}` : ''}{' '}
                    <span className="text-red">
                      {fmtSignedMoney(-range.unrecordedFees)}
                    </span>
                  </span>
                )}
                {Math.abs(range.otherChanges) >= 0.005 && (
                  <span title="Today's balance is the exchange's own figure. It differs from the trades and transfers on record by this much: funding payments, fee differences, anything the exchange did not report as a trade or a transfer.">
                    Other changes{' '}
                    <span className={range.otherChanges < 0 ? 'text-red' : 'text-green'}>
                      {fmtSignedMoney(range.otherChanges)}
                    </span>
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 max-[640px]:grid-cols-1">
            <div
              className={`relative overflow-hidden rounded-rail py-4 px-[18px] border animate-[fadeup_0.4s_ease-out_0.08s_both] ${
                realizedLead < 0
                  ? 'border-[color-mix(in_srgb,var(--red)_30%,transparent)] bg-[color-mix(in_srgb,var(--red)_6%,transparent)]'
                  : 'border-[color-mix(in_srgb,var(--green)_30%,transparent)] bg-[color-mix(in_srgb,var(--green)_6%,transparent)]'
              }`}
            >
              <Sheen key={sheenKey} delay={120} />
              {refreshing && <Shimmer />}
              <span className="text-[10.5px] font-extrabold tracking-[0.5px] text-faint uppercase">
                Total Realized Gains
              </span>
              <div
                className={`font-mono text-[24px] font-extrabold tracking-[-0.6px] mt-1.5 tabular-nums ${realizedLead < 0 ? 'text-red' : 'text-green'}`}
              >
                {/* On the switch's basis, like the P&L calendar it has to tie
                    out to (2026-09-28: before fees it read 376.87 against the
                    calendar's 336.87 for the same days, when the page led
                    before fees and the calendar after). The other basis is
                    one hover away.
                    hoverOnly: the breakdown opens on hover, without the dotted
                    underline, so the card reads as clean numbers. */}
                <PnlBreakdown
                  gross={range.realized}
                  net={range.realizedNet}
                  feesSince={feesSince}
                  heading={`${fmtMediumDate(fromDate)} — ${fmtMediumDate(toDate)}`}
                  hoverOnly
                >
                  {fmtSignedMoney(realizedShown)}
                </PnlBreakdown>
              </div>
            </div>
            {/* The whole tile is the button into the breakdown: the days'
                % added, and the day list it comes from. */}
            <button
              type="button"
              onClick={() => setReturnOpen(true)}
              aria-haspopup="dialog"
              className="group relative overflow-hidden rounded-rail border border-hair bg-surface2 py-4 px-[18px] text-left font-body cursor-pointer transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-accent-line hover:shadow-[0_14px_34px_-16px_var(--glow)] focus-visible:outline-none focus-visible:border-accent-line focus-visible:shadow-[0_0_0_3px_var(--glow)] animate-[fadeup_0.4s_ease-out_0.16s_both]"
            >
              <Sheen key={sheenKey} delay={240} />
              {refreshing && <Shimmer />}
              <span className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-extrabold tracking-[0.5px] text-faint uppercase">
                  Period Return
                </span>
                <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-muted transition-colors group-hover:text-accent">
                  Breakdown
                  <ChevronRight
                    size={13}
                    className="transition-transform duration-200 group-hover:translate-x-0.5"
                  />
                </span>
              </span>
              <span
                className={`block font-mono text-[24px] font-extrabold tracking-[-0.6px] mt-1.5 mb-1 tabular-nums ${(periodShown.added ?? 0) < 0 ? 'text-red' : 'text-accent'}`}
                title={
                  periodShown.addedGross === null
                    ? undefined
                    : `${otherBasisTitle(basis)}: ${fmtSignedPct(periodShown.addedGross, 2)}`
                }
              >
                {/* Same basis as the gains tile beside it — one basis per
                    pair, or the two read as disagreeing. */}
                {periodShown.added === null ? '—' : fmtSignedPct(returnShown, 2)}
              </span>
              <span className="block text-[11px] text-muted font-semibold">
                {periodShown.unmeasured > 0
                  ? `${range.period.measured} of ${range.period.measured + range.period.unmeasured} trading days measured`
                  : range.period.measured > 0
                    ? `Sum of ${range.period.measured} daily return${range.period.measured === 1 ? '' : 's'}${filtered ? ' · filtered' : ''}`
                    : 'No closed trades in this range'}
              </span>
            </button>
          </div>

          <PeriodReturnModal
            open={returnOpen}
            onClose={() => setReturnOpen(false)}
            from={fromDate}
            to={toDate}
            result={periodShown}
            filtered={filtered}
            basis={basis}
          />
        </div>
      )}
    </section>
  )
}
