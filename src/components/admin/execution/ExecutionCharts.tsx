import { useMemo, useState, type PointerEvent, type ReactNode } from 'react'
import { niceTicks, type Ticks } from '../../../lib/chartTicks'
import { seriesColor } from '../../../lib/chart'
import { fmtShortDate } from '../../../lib/format'
import {
  TONE_TEXT,
  dayAt,
  dayIndex,
  daySpan,
  fmtAxisBps,
  fmtAxisMs,
  fmtBps,
  fmtCost,
  fmtMs,
  slipTone,
} from '../../../lib/execution'
import { useElementWidth } from '../../../hooks/useElementWidth'
import type { ExecutionDay } from '../../../types/execution'

const H = 240
const TOP = 12
const BOTTOM = 28
const AXIS = 56
const PLOT = H - TOP - BOTTOM

const FIRST_COLOR = seriesColor('first-fill', 0)
const LAST_COLOR = seriesColor('last-fill', 1)
// Pink, not the palette's teal: a teal dot on a green bar would not read.
const MASTER_COLOR = seriesColor('master', 3)

interface FrameProps {
  days: ExecutionDay[]
  from: string
  to: string
  axis: Ticks
  axisLabel: (v: number) => string
  /** The plot itself, given the geometry. */
  draw: (g: Geometry) => ReactNode
  /** The hover readout for one day. */
  readout: (d: ExecutionDay) => ReactNode
  label: string
}

interface Geometry {
  width: number
  slot: number
  xOf: (day: string) => number
  yOf: (v: number) => number
  hover: ExecutionDay | null
}

/**
 * One UTC day per slot across the whole date window, so a quiet day is a gap
 * rather than squeezed out; a y-axis of round values; hover reads one day.
 */
function DailyFrame({ days, from, to, axis, axisLabel, draw, readout, label }: FrameProps) {
  const [ref, width] = useElementWidth(720)
  const [hoverDay, setHoverDay] = useState<string | null>(null)
  const span = daySpan(from, to)
  const plotW = Math.max(1, width - AXIS)
  const slot = plotW / span
  const xOf = (day: string) => AXIS + (dayIndex(from, day) + 0.5) * slot
  const yOf = (v: number) => TOP + ((axis.max - v) / (axis.max - axis.min || 1)) * PLOT

  // About one date per 84px, always on whole days.
  const every = Math.max(1, Math.ceil(span / Math.max(2, Math.floor(plotW / 84))))
  const xLabels: string[] = []
  for (let i = 0; i < span; i += every) xLabels.push(dayAt(from, i))

  const byDay = useMemo(() => new Map(days.map((d) => [d.day, d])), [days])
  const hover = hoverDay ? (byDay.get(hoverDay) ?? null) : null

  const track = (e: PointerEvent<HTMLDivElement>) => {
    if (days.length === 0) return
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left
    let best: string | null = null
    let gap = Infinity
    for (const d of days) {
      const g = Math.abs(xOf(d.day) - x)
      if (g < gap) {
        gap = g
        best = d.day
      }
    }
    setHoverDay(best)
  }

  return (
    <div ref={ref} className="relative w-full">
      <div className="relative touch-pan-y" onPointerMove={track} onPointerLeave={() => setHoverDay(null)}>
        <svg viewBox={`0 0 ${width} ${H}`} className="block w-full" style={{ height: H }} role="img" aria-label={label}>
          <g data-axis="">
            {axis.ticks.map((t) => (
              <g key={t}>
                {t !== 0 && <line x1={AXIS} y1={yOf(t)} x2={width} y2={yOf(t)} stroke="var(--hair)" strokeWidth="1" />}
                <text x={AXIS - 8} y={yOf(t) + 3.5} textAnchor="end" className="fill-muted font-mono text-[10.5px]">
                  {axisLabel(t)}
                </text>
              </g>
            ))}
            {xLabels.map((day) => (
              <text key={day} x={xOf(day)} y={H - 8} textAnchor="middle" className="fill-muted font-mono text-[10.5px]">
                {fmtShortDate(day)}
              </text>
            ))}
          </g>
          <line x1={AXIS} y1={yOf(0)} x2={width} y2={yOf(0)} stroke="var(--border)" strokeWidth="1" strokeDasharray="4 4" />
          {hover && (
            <rect
              x={xOf(hover.day) - Math.max(slot, 8) / 2}
              y={TOP}
              width={Math.max(slot, 8)}
              height={PLOT}
              fill="var(--text)"
              opacity="0.05"
            />
          )}
          {draw({ width, slot, xOf, yOf, hover })}
        </svg>

        {hover && (
          <div
            className="pointer-events-none absolute top-2 z-10 rounded-card border border-border bg-surface2/97 px-3 py-2 backdrop-blur-sm"
            style={{
              left: xOf(hover.day),
              transform: `translateX(${xOf(hover.day) > width * 0.6 ? 'calc(-100% - 12px)' : '12px'})`,
            }}
          >
            <div className="whitespace-nowrap font-mono text-[10.5px] text-muted">
              {fmtShortDate(hover.day)} (UTC) · {hover.signals} {hover.signals === 1 ? 'signal' : 'signals'} ·{' '}
              {hover.fills} {hover.fills === 1 ? 'fill' : 'fills'}
            </div>
            {readout(hover)}
          </div>
        )}
      </div>
    </div>
  )
}

function Legend({ items }: { items: { color: string; label: string; dashed?: boolean }[] }) {
  return (
    <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1">
      {items.map((it) => (
        <span key={it.label} className="flex items-center gap-1.5 text-[12px] text-muted">
          <span
            className="inline-block h-0.5 w-4 rounded-full"
            style={
              it.dashed
                ? { backgroundImage: `linear-gradient(90deg, ${it.color} 60%, transparent 0)`, backgroundSize: '6px 2px' }
                : { background: it.color }
            }
          />
          {it.label}
        </span>
      ))}
    </div>
  )
}

function Line({ label, value, color, className = '' }: { label: string; value: ReactNode; color?: string; className?: string }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 whitespace-nowrap font-mono text-[12px] ${className}`}>
      <span className="text-muted" style={color ? { color } : undefined}>
        {label}
      </span>
      <span className="font-bold">{value}</span>
    </div>
  )
}

function pathOf(points: { x: number; y: number }[]): string {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
}

/**
 * How fast orders filled, day by day: the median time to an account's first
 * fill, and the median time until the last account of a signal had filled.
 */
export function SpeedChart({ days, from, to }: { days: ExecutionDay[]; from: string; to: string }) {
  const axis = useMemo(() => {
    const vals = [0]
    for (const d of days) {
      if (d.first_fill_ms !== null) vals.push(d.first_fill_ms)
      if (d.last_fill_ms !== null) vals.push(d.last_fill_ms)
    }
    return niceTicks(0, Math.max(...vals), 4)
  }, [days])

  return (
    <>
      <Legend
        items={[
          { color: FIRST_COLOR, label: 'First fill (typical)' },
          { color: LAST_COLOR, label: 'Last account filled (typical)', dashed: true },
        ]}
      />
      <DailyFrame
        days={days}
        from={from}
        to={to}
        axis={axis}
        axisLabel={fmtAxisMs}
        label="Order speed by day"
        draw={({ xOf, yOf, hover }) => {
          const series = (key: 'first_fill_ms' | 'last_fill_ms') =>
            days.filter((d) => d[key] !== null).map((d) => ({ x: xOf(d.day), y: yOf(d[key] as number), day: d.day }))
          const first = series('first_fill_ms')
          const last = series('last_fill_ms')
          return (
            <>
              <path d={pathOf(last)} fill="none" stroke={LAST_COLOR} strokeWidth="1.8" strokeDasharray="6 4" strokeLinejoin="round" />
              <path d={pathOf(first)} fill="none" stroke={FIRST_COLOR} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
              {last.map((p) => (
                <circle key={`l${p.day}`} cx={p.x} cy={p.y} r={hover?.day === p.day ? 4.5 : 2.5} fill={LAST_COLOR} />
              ))}
              {first.map((p) => (
                <circle
                  key={`f${p.day}`}
                  cx={p.x}
                  cy={p.y}
                  r={hover?.day === p.day ? 4.5 : 3}
                  fill={FIRST_COLOR}
                  stroke="var(--surface)"
                  strokeWidth="1.5"
                />
              ))}
            </>
          )
        }}
        readout={(d) => (
          <div className="mt-1 flex flex-col gap-0.5">
            <Line label="First fill" color={FIRST_COLOR} value={fmtMs(d.first_fill_ms)} />
            <Line label="9 in 10 within" value={fmtMs(d.first_fill_p90_ms)} />
            <Line label="Last account" color={LAST_COLOR} value={fmtMs(d.last_fill_ms)} />
            {d.transit_ms !== null && <Line label="Alert on the way" value={fmtMs(d.transit_ms)} />}
          </div>
        )}
      />
    </>
  )
}

/**
 * Slippage against the signal's price, day by day: a bar for every account's
 * fills together (above the line = worse), a dot for the master's own.
 */
export function SlippageChart({ days, from, to }: { days: ExecutionDay[]; from: string; to: string }) {
  const axis = useMemo(() => {
    const vals = [0]
    for (const d of days) {
      if (d.slip_signal_bps !== null) vals.push(d.slip_signal_bps)
      if (d.master_slip_signal_bps !== null) vals.push(d.master_slip_signal_bps)
    }
    return niceTicks(Math.min(...vals), Math.max(...vals), 4)
  }, [days])

  return (
    <>
      <Legend
        items={[
          { color: 'var(--red)', label: 'Above the line: worse than the signal' },
          { color: 'var(--green)', label: 'Below: better' },
          { color: MASTER_COLOR, label: 'Master' },
        ]}
      />
      <DailyFrame
        days={days}
        from={from}
        to={to}
        axis={axis}
        axisLabel={fmtAxisBps}
        label="Slippage against the signal's price by day"
        draw={({ slot, xOf, yOf, hover }) => {
          const barW = Math.max(3, Math.min(22, slot * 0.62))
          const zero = yOf(0)
          return (
            <>
              {days.map((d) => {
                if (d.slip_signal_bps === null) return null
                const y = yOf(d.slip_signal_bps)
                const tone = slipTone(d.slip_signal_bps)
                const fill = tone === 'bad' ? 'var(--red)' : tone === 'good' ? 'var(--green)' : 'var(--muted)'
                return (
                  <rect
                    key={d.day}
                    x={xOf(d.day) - barW / 2}
                    y={Math.min(y, zero)}
                    width={barW}
                    height={Math.max(1.5, Math.abs(zero - y))}
                    rx="2"
                    fill={fill}
                    opacity={hover && hover.day !== d.day ? 0.55 : 0.9}
                  />
                )
              })}
              {days.map((d) =>
                d.master_slip_signal_bps === null ? null : (
                  <circle
                    key={`m${d.day}`}
                    cx={xOf(d.day)}
                    cy={yOf(d.master_slip_signal_bps)}
                    r={hover?.day === d.day ? 4.5 : 3.2}
                    fill={MASTER_COLOR}
                    stroke="var(--surface)"
                    strokeWidth="1.5"
                  />
                ),
              )}
            </>
          )
        }}
        readout={(d) => (
          <div className="mt-1 flex flex-col gap-0.5">
            <Line label="Every account" value={<span className={TONE_TEXT[slipTone(d.slip_signal_bps)]}>{fmtBps(d.slip_signal_bps)}</span>} />
            <Line
              label="Master"
              color={MASTER_COLOR}
              value={<span className={TONE_TEXT[slipTone(d.master_slip_signal_bps)]}>{fmtBps(d.master_slip_signal_bps)}</span>}
            />
            <Line
              label="Customers vs master"
              value={<span className={TONE_TEXT[slipTone(d.customers_gap_bps)]}>{fmtBps(d.customers_gap_bps)}</span>}
            />
            <Line label="Cost" value={fmtCost(d.cost_signal_usd)} />
          </div>
        )}
      />
    </>
  )
}
