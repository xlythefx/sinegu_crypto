import { useMemo, useState, type PointerEvent } from 'react'
import { fmtAxisMoney, niceTicks } from '../../../../lib/chartTicks'
import { fmtDateTimeUtc, fmtShortDate, fmtSignedMoney, fmtSignedPct } from '../../../../lib/format'
import { atMs, changeLabel, fmtSize, type CurvePoint } from '../../../../lib/strategySizing'
import { useElementWidth } from '../../../../hooks/useElementWidth'
import type { SizingChange, SizingPeriod } from '../../../../types/strategySizing'
import { WHAT_IF_COLOR, changeTitle } from './sizingShared'

const H = 280
const TOP = 12
const BOTTOM = 28
const AXIS = 52
const PLOT = H - TOP - BOTTOM
/** A change label's width and row height; labels that would touch go a row down. */
const PILL_W = 96
const PILL_ROW = 38
const MAX_ROWS = 3

interface SizingChartProps {
  points: CurvePoint[]
  changes: SizingChange[]
  periods: SizingPeriod[]
  /** The x window, ms. */
  start: number
  end: number
  unit: 'pct' | 'usd'
  /** The "what if" size, or null for no comparison line. */
  whatIf: number | null
}

/**
 * The coin's running result over time with a dashed line at every size change
 * an admin made, labelled with the change and its UTC time, and every stretch
 * at one size shaded apart. The "what if" line is the same closes at one size.
 */
export default function SizingChart({ points, changes, periods, start, end, unit, whatIf }: SizingChartProps) {
  const [ref, width] = useElementWidth(720)
  const [hover, setHover] = useState<number | null>(null)
  const pct = unit === 'pct'
  const span = Math.max(1, end - start)
  const plotW = Math.max(1, width - AXIS)
  const xOf = (ms: number) => AXIS + ((ms - start) / span) * plotW

  const value = (p: CurvePoint, what: 'actual' | 'whatIf') =>
    what === 'actual' ? (pct ? p.pct : p.pnl) : pct ? p.whatIfPct : p.whatIfPnl

  const axis = useMemo(() => {
    const vals = [0]
    for (const p of points) {
      vals.push(pct ? p.pct : p.pnl)
      if (whatIf !== null) vals.push(pct ? p.whatIfPct : p.whatIfPnl)
    }
    return niceTicks(Math.min(...vals), Math.max(...vals), 4)
  }, [points, pct, whatIf])
  const yOf = (v: number) => TOP + ((axis.max - v) / (axis.max - axis.min || 1)) * PLOT

  const path = (what: 'actual' | 'whatIf') => {
    if (points.length === 0) return ''
    const segs = [`M${AXIS},${yOf(0).toFixed(1)}`]
    for (const p of points) segs.push(`L${xOf(p.at).toFixed(1)},${yOf(value(p, what)).toFixed(1)}`)
    // Flat to the window's end: nothing closed after the last day.
    segs.push(`L${width},${yOf(value(points[points.length - 1], what)).toFixed(1)}`)
    return segs.join(' ')
  }

  // Change labels, each in the first row where it does not touch another.
  const labels = useMemo(() => {
    const lastX: number[] = []
    return changes.map((c) => {
      const x = AXIS + ((atMs(c.at) - start) / span) * plotW
      let row = 0
      while (row < MAX_ROWS && lastX[row] !== undefined && x - lastX[row] < PILL_W + 6) row++
      if (row < MAX_ROWS) lastX[row] = x
      return { c, x, row: row < MAX_ROWS ? row : null }
    })
  }, [changes, start, span, plotW])
  const rows = labels.reduce((n, l) => Math.max(n, l.row === null ? 0 : l.row + 1), 0)

  const bands = periods
    .map((p, i) => {
      const a = Math.max(start, atMs(p.from))
      const b = Math.min(end, p.to ? atMs(p.to) : end)
      return { i, x: xOf(a), w: xOf(b) - xOf(a) }
    })
    .filter((b) => b.w > 0)

  // Date labels along the bottom: about one per 110px, evenly spread in time.
  const ticks = Math.max(2, Math.min(8, Math.floor(plotW / 110)))
  const xLabels = Array.from({ length: ticks }, (_, i) => start + (span * i) / (ticks - 1))

  const track = (e: PointerEvent<HTMLDivElement>) => {
    if (points.length === 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    let best = 0
    let gap = Infinity
    points.forEach((p, i) => {
      const d = Math.abs(xOf(p.at) - x)
      if (d < gap) {
        gap = d
        best = i
      }
    })
    setHover(best)
  }

  const hovered = hover !== null ? points[hover] : null
  const liveSize = hovered
    ? periods.reduce<SizingPeriod | null>((hit, p) => (atMs(p.from) <= hovered.at ? p : hit), periods[0] ?? null)
    : null
  const fmt = (v: number) => (pct ? fmtSignedPct(v, 2) : fmtSignedMoney(v))

  return (
    <div ref={ref} className="relative w-full">
      {/* Change labels: above the plot, staggered so none overlap. */}
      {rows > 0 && (
        <div className="relative" style={{ height: rows * PILL_ROW }}>
          {labels.map(({ c, x, row }) =>
            row === null ? null : (
              <div
                key={`${c.at}-${c.base_to}`}
                className="absolute flex flex-col items-center"
                // The line stays true; a label near an edge slides inward.
                style={{
                  left: Math.min(Math.max(x, PILL_W / 2), width - PILL_W / 2),
                  top: row * PILL_ROW,
                  transform: 'translateX(-50%)',
                }}
                title={changeTitle(c)}
              >
                <span className="whitespace-nowrap rounded-pill border border-accent-line bg-accent-soft px-2 py-px font-mono text-[11px] font-bold text-accent">
                  {changeLabel(c)}
                </span>
                <span className="mt-px whitespace-nowrap font-mono text-[10.5px] text-muted">
                  {c.source === 'signal_log' ? '≈ ' : ''}
                  {fmtDateTimeUtc(c.at)}
                </span>
              </div>
            ),
          )}
        </div>
      )}

      <div className="relative touch-pan-y" onPointerMove={track} onPointerLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${width} ${H}`} className="block w-full" style={{ height: H }}>
          {bands.map((b) => (
            <rect
              key={b.i}
              x={b.x}
              y={TOP}
              width={b.w}
              height={PLOT}
              fill="var(--text)"
              opacity={b.i % 2 === 1 ? 0.045 : 0}
            />
          ))}
          <g data-axis="">
            {/* Each stretch says the size it traded at, at its foot. */}
            {bands.length > 1 &&
              bands.map((b) =>
                b.w >= 64 && periods[b.i].base_size !== null ? (
                  <text
                    key={`size-${b.i}`}
                    x={b.x + b.w / 2}
                    y={TOP + PLOT - 7}
                    textAnchor="middle"
                    className="fill-muted font-mono text-[10.5px]"
                  >
                    size {fmtSize(periods[b.i].base_size)}
                  </text>
                ) : null,
              )}
            {axis.ticks.map((t) => (
              <g key={t}>
                {t !== 0 && <line x1={AXIS} y1={yOf(t)} x2={width} y2={yOf(t)} stroke="var(--hair)" strokeWidth="1" />}
                <text x={AXIS - 8} y={yOf(t) + 3.5} textAnchor="end" className="fill-muted font-mono text-[10.5px]">
                  {pct ? `${t}%` : fmtAxisMoney(t, axis.step)}
                </text>
              </g>
            ))}
            {xLabels.map((ms, i) => (
              <text
                key={ms}
                x={xOf(ms)}
                y={H - 8}
                textAnchor={i === 0 ? 'start' : i === xLabels.length - 1 ? 'end' : 'middle'}
                className="fill-muted font-mono text-[10.5px]"
              >
                {fmtShortDate(new Date(ms).toISOString())}
              </text>
            ))}
          </g>
          <line x1={AXIS} y1={yOf(0)} x2={width} y2={yOf(0)} stroke="var(--border)" strokeWidth="1" strokeDasharray="4 4" />
          {labels.map(({ c, x }) => (
            <line
              key={`l-${c.at}-${c.base_to}`}
              x1={x}
              y1={TOP - 12}
              x2={x}
              y2={TOP + PLOT}
              stroke="var(--accent)"
              strokeWidth="1.5"
              strokeDasharray="5 4"
              opacity="0.85"
            />
          ))}
          {whatIf !== null && (
            <path d={path('whatIf')} fill="none" stroke={WHAT_IF_COLOR} strokeWidth="1.8" strokeDasharray="6 4" strokeLinejoin="round" />
          )}
          <path d={path('actual')} fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
          {hovered && (
            <>
              <line x1={xOf(hovered.at)} y1={TOP} x2={xOf(hovered.at)} y2={TOP + PLOT} stroke="var(--muted)" strokeWidth="1" opacity="0.5" />
              <circle cx={xOf(hovered.at)} cy={yOf(value(hovered, 'actual'))} r="4.5" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
              {whatIf !== null && (
                <circle cx={xOf(hovered.at)} cy={yOf(value(hovered, 'whatIf'))} r="4" fill={WHAT_IF_COLOR} stroke="var(--surface)" strokeWidth="2" />
              )}
            </>
          )}
        </svg>

        {hovered && (
          <div
            className="pointer-events-none absolute top-2 z-10 rounded-card border border-border bg-surface2/97 px-3 py-2 backdrop-blur-sm"
            style={{
              left: xOf(hovered.at),
              transform: `translateX(${xOf(hovered.at) > width * 0.65 ? 'calc(-100% - 12px)' : '12px'})`,
            }}
          >
            <div className="whitespace-nowrap font-mono text-[10.5px] text-faint">
              {fmtShortDate(hovered.day)} (UTC) · {hovered.trades} {hovered.trades === 1 ? 'close' : 'closes'}
            </div>
            <div className={`whitespace-nowrap font-mono text-[15px] font-extrabold ${value(hovered, 'actual') < 0 ? 'text-red' : 'text-green'}`}>
              {fmt(value(hovered, 'actual'))}
              <span className="ml-1.5 text-[10.5px] font-semibold text-faint">so far</span>
            </div>
            {whatIf !== null && (
              <div className="whitespace-nowrap font-mono text-[12px] font-bold" style={{ color: WHAT_IF_COLOR }}>
                {fmt(value(hovered, 'whatIf'))}
                <span className="ml-1.5 text-[10.5px] font-semibold text-faint">at size {fmtSize(whatIf)}</span>
              </div>
            )}
            {liveSize && (
              <div className="whitespace-nowrap font-mono text-[11px] text-muted">
                Size then: {fmtSize(liveSize.base_size)}
                {liveSize.max_size !== null && ` · max ${fmtSize(liveSize.max_size)}`}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
