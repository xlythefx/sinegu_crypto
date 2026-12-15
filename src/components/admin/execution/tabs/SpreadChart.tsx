import { useState, type PointerEvent } from 'react'
import { niceTicks } from '../../../../lib/chartTicks'
import { fmtAxisPctOfBps, fmtPctOfBps } from '../../../../lib/execution'
import type { SlipBin, SlipDistribution } from '../../../../lib/executionFills'
import { useElementWidth } from '../../../../hooks/useElementWidth'
import { HoverBox } from './parts'

const H = 240
const TOP = 34
const BOTTOM = 30
const AXIS = 44
const RIGHT = 10
const PLOT = H - TOP - BOTTOM

const fmtBin = (b: SlipBin) => `${b.from < 0 ? '−' : b.from > 0 ? '+' : ''}${fmtPctOfBps(b.from)} to ${b.to < 0 ? '−' : b.to > 0 ? '+' : ''}${fmtPctOfBps(b.to)}`

/**
 * How many fills landed at each price difference: green bars at or better
 * than the yardstick, red worse. Dashed lines mark the typical fill (half
 * were better), 1 in 10 and 1 in 100.
 */
export default function SpreadChart({ dist }: { dist: SlipDistribution }) {
  const [ref, width] = useElementWidth(560)
  const [hover, setHover] = useState<number | null>(null)
  const bins = dist.bins
  if (bins.length === 0) return null

  const lo = bins[0].from
  const hi = bins[bins.length - 1].to
  const plotW = Math.max(1, width - AXIS - RIGHT)
  const xOf = (bps: number) => AXIS + ((bps - lo) / (hi - lo || 1)) * plotW
  const axis = niceTicks(0, Math.max(1, ...bins.map((b) => b.count)), 4)
  const yOf = (n: number) => TOP + ((axis.max - n) / (axis.max || 1)) * PLOT
  const barW = Math.max(1, plotW / bins.length - 1.5)

  const xTicks = niceTicks(lo, hi, Math.max(2, Math.min(6, Math.floor(plotW / 80)))).ticks.filter((t) => t >= lo && t <= hi)
  const markers = [
    { v: dist.p50, label: 'Typical' },
    { v: dist.p90, label: '1 in 10' },
    { v: dist.p99, label: '1 in 100' },
  ].filter((m): m is { v: number; label: string } => m.v !== null && m.v >= lo && m.v <= hi)

  const track = (e: PointerEvent<HTMLDivElement>) => {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left
    const i = Math.floor(((x - AXIS) / plotW) * bins.length)
    setHover(i >= 0 && i < bins.length ? i : null)
  }

  return (
    <div ref={ref} className="relative w-full">
      <div className="relative touch-pan-y" onPointerMove={track} onPointerLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${width} ${H}`} className="block w-full" style={{ height: H }} role="img" aria-label="How many fills at each price difference">
          <g data-axis="">
            {axis.ticks.map((t) => (
              <g key={t}>
                <line x1={AXIS} y1={yOf(t)} x2={width - RIGHT} y2={yOf(t)} stroke="var(--hair)" />
                <text x={AXIS - 8} y={yOf(t) + 3.5} textAnchor="end" className="fill-muted font-mono text-[10.5px]">
                  {t}
                </text>
              </g>
            ))}
            {xTicks.map((t) => (
              <text key={t} x={xOf(t)} y={H - 10} textAnchor="middle" className="fill-muted font-mono text-[10.5px]">
                {fmtAxisPctOfBps(t)}
              </text>
            ))}
          </g>
          {bins.map((b, i) => {
            const mid = (b.from + b.to) / 2
            return (
              <rect
                key={i}
                x={xOf(b.from) + 0.75}
                y={yOf(b.count)}
                width={barW}
                height={Math.max(0, TOP + PLOT - yOf(b.count))}
                rx="2"
                fill={mid <= 0 ? 'var(--green)' : 'var(--red)'}
                opacity={hover === i ? 0.95 : 0.6}
              />
            )
          })}
          {lo < 0 && hi > 0 && <line x1={xOf(0)} y1={TOP - 6} x2={xOf(0)} y2={TOP + PLOT} stroke="var(--text)" strokeWidth="1.2" opacity="0.5" />}
          {markers.map((m, i) => (
            <g key={m.label}>
              <line x1={xOf(m.v)} y1={16 + (i % 2) * 12} x2={xOf(m.v)} y2={TOP + PLOT} stroke="var(--accent)" strokeWidth="1.3" strokeDasharray="4 3" />
              <text
                x={xOf(m.v)}
                y={12 + (i % 2) * 12}
                textAnchor={xOf(m.v) > width - 60 ? 'end' : 'middle'}
                className="fill-accent font-mono text-[10px] font-semibold"
              >
                {m.label}
              </text>
            </g>
          ))}
        </svg>
        {hover !== null && (
          <HoverBox x={xOf((bins[hover].from + bins[hover].to) / 2)} width={width}>
            <div className="font-mono text-[10.5px] text-muted">{fmtBin(bins[hover])}</div>
            <div className="mt-0.5 font-semibold">
              {bins[hover].count.toLocaleString()} {bins[hover].count === 1 ? 'fill' : 'fills'}
            </div>
          </HoverBox>
        )}
      </div>
    </div>
  )
}
