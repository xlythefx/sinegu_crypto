import { useMemo, useState, type PointerEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { niceTicks } from '../../../../lib/chartTicks'
import { displaySymbol } from '../../../../lib/chart'
import { fmtDateTimeUtc } from '../../../../lib/format'
import { TONE_TEXT, fmtAxisMs, fmtAxisPctOfBps, fmtMs, fmtNotional, signalLogLink, slipTone, slipWords } from '../../../../lib/execution'
import { FIT_MAX_MS, fitAt, percentileOf, type SpeedFit, type SpeedPoint } from '../../../../lib/executionFills'
import { useElementWidth } from '../../../../hooks/useElementWidth'
import { HoverBox } from './parts'
import { ROLE_COLOR, ROLE_LABEL } from './constants'

const H = 340
const TOP = 14
const BOTTOM = 34
const AXIS = 58
const RIGHT = 14
const PLOT = H - TOP - BOTTOM

/** Round times for a log axis. */
const MS_TICKS = [10, 20, 50, 100, 200, 500, 1_000, 2_000, 5_000, 10_000, 20_000, 50_000, 120_000]

/** Customers first, so the master and the sub-master sit on top. */
const DRAW_ORDER = { customer: 0, staff: 1, submaster: 2, master: 3 } as const

/**
 * Every fill as a dot: how long after the alert reached us it filled (across,
 * on a log scale so 100 ms and 2 s both have room) against its price (up =
 * worse). Dot size = order size. The line is the trend (dashed when it is not
 * clear). Hover a dot for the fill; click it to open its signal in the
 * Signal Log. Prices beyond the middle 98 % sit on the edge, ringed.
 */
export default function SpeedScatter({ points, fit }: { points: SpeedPoint[]; fit: SpeedFit }) {
  const [ref, width] = useElementWidth(760)
  const navigate = useNavigate()
  const [hover, setHover] = useState<SpeedPoint | null>(null)

  const geo = useMemo(() => {
    const ms = points.map((p) => Math.max(1, p.ms))
    const msMin = Math.max(10, Math.min(...ms))
    const msMax = Math.min(120_000, Math.max(...ms))
    const lo = [...MS_TICKS].reverse().find((t) => t <= msMin) ?? 10
    let hi = MS_TICKS.find((t) => t >= msMax) ?? 120_000
    if (hi <= lo) hi = MS_TICKS[MS_TICKS.indexOf(lo) + 1] ?? lo * 10
    const sorted = points.map((p) => p.bps).sort((a, b) => a - b)
    const yLo = Math.min(0, percentileOf(sorted, 1) ?? 0)
    const yHi = Math.max(0, percentileOf(sorted, 99) ?? 1)
    const axis = niceTicks(yLo, yHi, 5)
    const maxUsd = Math.max(1, ...points.map((p) => p.usd))
    return { lo, hi, axis, maxUsd }
  }, [points])

  const plotW = Math.max(1, width - AXIS - RIGHT)
  const logLo = Math.log10(geo.lo)
  const logSpan = Math.log10(geo.hi) - logLo || 1
  const xOf = (ms: number) => AXIS + ((Math.log10(Math.min(geo.hi, Math.max(geo.lo, ms))) - logLo) / logSpan) * plotW
  const yRaw = (bps: number) => TOP + ((geo.axis.max - bps) / (geo.axis.max - geo.axis.min || 1)) * PLOT
  const yOf = (bps: number) => yRaw(Math.min(geo.axis.max, Math.max(geo.axis.min, bps)))
  const off = (bps: number) => bps > geo.axis.max || bps < geo.axis.min
  const rOf = (usd: number) => 2.2 + 4.3 * Math.sqrt(usd / geo.maxUsd)

  let xTicks = MS_TICKS.filter((t) => t >= geo.lo && t <= geo.hi)
  if (xTicks.length > 1 && plotW / xTicks.length < 56) xTicks = xTicks.filter((_, i) => i % 2 === 0)

  const ordered = useMemo(
    () => [...points].sort((a, b) => DRAW_ORDER[a.role] - DRAW_ORDER[b.role]),
    [points],
  )

  // The trend, drawn as a curve: straight in ms, which a log axis bends.
  let trend = ''
  if (fit.perHundredMs !== null) {
    const end = Math.min(geo.hi, FIT_MAX_MS)
    const steps = 48
    for (let i = 0; i <= steps; i++) {
      const ms = 10 ** (logLo + ((Math.log10(end) - logLo) * i) / steps)
      const y = fitAt(fit, ms) as number
      if (y < geo.axis.min || y > geo.axis.max) continue
      trend += `${trend ? 'L' : 'M'}${xOf(ms).toFixed(1)},${yRaw(y).toFixed(1)}`
    }
  }

  const track = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - box.left
    const y = e.clientY - box.top
    let best: SpeedPoint | null = null
    let gap = 16 * 16
    for (const p of points) {
      const d = (xOf(p.ms) - x) ** 2 + (yOf(p.bps) - y) ** 2
      if (d < gap) {
        gap = d
        best = p
      }
    }
    setHover(best)
  }

  const open = () => {
    if (!hover) return
    const f = hover.fill
    navigate(signalLogLink({ exchange: f.exchange, coin: f.coin, at: f.at, account: f.account }))
  }

  return (
    <div ref={ref} className="relative w-full">
      <div
        className={`relative touch-pan-y ${hover ? 'cursor-pointer' : ''}`}
        onPointerMove={track}
        onPointerLeave={() => setHover(null)}
        onClick={open}
      >
        <svg
          viewBox={`0 0 ${width} ${H}`}
          className="block w-full"
          style={{ height: H }}
          role="img"
          aria-label={`${points.length} fills: time to fill against price`}
        >
          <g data-axis="">
            {geo.axis.ticks.map((t) => (
              <g key={t}>
                <line x1={AXIS} y1={yRaw(t)} x2={width - RIGHT} y2={yRaw(t)} stroke={t === 0 ? 'var(--border)' : 'var(--hair)'} strokeDasharray={t === 0 ? '4 4' : undefined} />
                <text x={AXIS - 8} y={yRaw(t) + 3.5} textAnchor="end" className="fill-muted font-mono text-[10.5px]">
                  {fmtAxisPctOfBps(t)}
                </text>
              </g>
            ))}
            {xTicks.map((t) => (
              <g key={t}>
                <line x1={xOf(t)} y1={TOP} x2={xOf(t)} y2={TOP + PLOT} stroke="var(--hair)" />
                <text x={xOf(t)} y={H - 14} textAnchor="middle" className="fill-muted font-mono text-[10.5px]">
                  {fmtAxisMs(t)}
                </text>
              </g>
            ))}
            <text x={AXIS} y={TOP + 10} className="fill-red font-mono text-[10px]" opacity="0.8">
              ▲ worse
            </text>
            <text x={AXIS} y={TOP + PLOT - 4} className="fill-green font-mono text-[10px]" opacity="0.8">
              ▼ better
            </text>
          </g>

          {ordered.map((p, i) => (
            <circle
              key={i}
              cx={xOf(p.ms)}
              cy={yOf(p.bps)}
              r={off(p.bps) ? 3 : rOf(p.usd)}
              fill={off(p.bps) ? 'none' : ROLE_COLOR[p.role]}
              fillOpacity={0.5}
              stroke={ROLE_COLOR[p.role]}
              strokeOpacity={off(p.bps) ? 0.9 : 0.25}
              strokeWidth={off(p.bps) ? 1.4 : 0.8}
            />
          ))}

          {trend && (
            <path
              d={trend}
              fill="none"
              stroke="var(--text)"
              strokeWidth="2.2"
              strokeDasharray={fit.clear ? undefined : '6 5'}
              opacity="0.85"
            />
          )}

          {hover && (
            <circle cx={xOf(hover.ms)} cy={yOf(hover.bps)} r={rOf(hover.usd) + 3} fill="none" stroke="var(--text)" strokeWidth="1.5" />
          )}
        </svg>

        {hover && (
          <HoverBox x={xOf(hover.ms)} width={width}>
            <div className="font-mono text-[10.5px] text-muted">
              {hover.fill.at ? fmtDateTimeUtc(hover.fill.at) : hover.fill.day} UTC
            </div>
            <div className="mt-0.5 font-semibold">
              {displaySymbol(hover.fill.coin)} · {hover.fill.account}
            </div>
            <div className="text-[11px] text-muted">
              {ROLE_LABEL[hover.role]} · {fmtNotional(hover.usd)}
            </div>
            <div className="mt-1">
              Filled in <b>{fmtMs(hover.ms)}</b>, <b className={TONE_TEXT[slipTone(hover.bps)]}>{slipWords(hover.bps)}</b>
            </div>
            <div className="mt-1 text-[11px] text-accent">Click to open in the Signal Log</div>
          </HoverBox>
        )}
      </div>
    </div>
  )
}
