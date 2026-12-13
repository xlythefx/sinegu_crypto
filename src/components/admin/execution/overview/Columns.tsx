import { useMemo, useState, type PointerEvent, type ReactNode } from 'react'
import { niceTicks } from '../../../../lib/chartTicks'
import { useElementWidth } from '../../../../hooks/useElementWidth'

export interface Column {
  key: string
  /** Under the column (one short line). */
  label: string
  /** A second, smaller line under the label. */
  sub?: string
  /** Null = nothing measured: an empty slot. */
  value: number | null
  /** Printed above the column when there is room. */
  top?: string
  /** Positive values worse (red) by default; `tone` overrides. */
  tone?: 'bad' | 'good' | 'neutral'
}

const H = 230
const TOP = 22
const BOTTOM = 40
const AXIS = 56
const PLOT = H - TOP - BOTTOM

const TONE_FILL = { bad: 'var(--red)', good: 'var(--green)', neutral: 'var(--muted)' } as const

/**
 * Columns from a dashed zero line, a y-axis of round values, drawn at the
 * box's real width; hovering (or tapping) a column shows its readout. Above
 * the line = worse, like the page's other charts.
 */
export default function Columns({
  items,
  axisLabel,
  readout,
  label,
}: {
  items: Column[]
  axisLabel: (v: number) => string
  readout: (index: number) => ReactNode
  label: string
}) {
  const [ref, width] = useElementWidth(640)
  const [hover, setHover] = useState<number | null>(null)
  const axis = useMemo(() => {
    const vals = [0, ...items.flatMap((c) => (c.value === null ? [] : [c.value]))]
    return niceTicks(Math.min(...vals), Math.max(...vals), 4)
  }, [items])

  const plotW = Math.max(1, width - AXIS)
  const slot = plotW / Math.max(1, items.length)
  const barW = Math.max(6, Math.min(52, slot * 0.56))
  const xOf = (i: number) => AXIS + (i + 0.5) * slot
  const yOf = (v: number) => TOP + ((axis.max - v) / (axis.max - axis.min || 1)) * PLOT
  const zero = yOf(0)
  // Labels under every column only when they fit; else every 2nd, 3rd...
  const every = Math.max(1, Math.ceil(64 / slot))
  // Keep a label inside the box: about 6 px per character of the mono font.
  const labelX = (i: number, text: string) => {
    const half = (text.length * 6.2) / 2
    return Math.min(Math.max(xOf(i), AXIS + half), width - half - 2)
  }

  const track = (e: PointerEvent<HTMLDivElement>) => {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left
    const i = Math.floor((x - AXIS) / slot)
    setHover(i >= 0 && i < items.length ? i : null)
  }

  return (
    <div ref={ref} className="relative w-full">
      <div className="relative touch-pan-y" onPointerMove={track} onPointerLeave={() => setHover(null)}>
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
            {items.map((c, i) =>
              i % every !== 0 ? null : (
                <g key={c.key}>
                  <text x={labelX(i, c.label)} y={H - 22} textAnchor="middle" className="fill-muted font-mono text-[10.5px]">
                    {c.label}
                  </text>
                  {c.sub && (
                    <text x={labelX(i, c.sub)} y={H - 8} textAnchor="middle" className="fill-muted font-mono text-[9.5px] opacity-75">
                      {c.sub}
                    </text>
                  )}
                </g>
              ),
            )}
          </g>
          <line x1={AXIS} y1={zero} x2={width} y2={zero} stroke="var(--border)" strokeWidth="1" strokeDasharray="4 4" />
          {hover !== null && (
            <rect x={xOf(hover) - slot / 2} y={TOP} width={slot} height={PLOT} fill="var(--text)" opacity="0.05" />
          )}
          {items.map((c, i) => {
            if (c.value === null) return null
            const y = yOf(c.value)
            const tone = c.tone ?? (c.value > 0 ? 'bad' : c.value < 0 ? 'good' : 'neutral')
            return (
              <g key={c.key}>
                <rect
                  x={xOf(i) - barW / 2}
                  y={Math.min(y, zero)}
                  width={barW}
                  height={Math.max(1.5, Math.abs(zero - y))}
                  rx="3"
                  fill={TONE_FILL[tone]}
                  opacity={hover !== null && hover !== i ? 0.5 : 0.9}
                />
                {c.top && slot >= 46 && (
                  <text
                    x={xOf(i)}
                    y={(c.value >= 0 ? Math.min(y, zero) : zero) - 6}
                    textAnchor="middle"
                    className="fill-text font-mono text-[10.5px] font-bold"
                  >
                    {c.top}
                  </text>
                )}
              </g>
            )
          })}
        </svg>

        {hover !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 rounded-card border border-border bg-surface2/97 px-3 py-2 backdrop-blur-sm"
            style={{
              left: xOf(hover),
              transform: `translateX(${xOf(hover) > width * 0.6 ? 'calc(-100% - 12px)' : '12px'})`,
            }}
          >
            {readout(hover)}
          </div>
        )}
      </div>
    </div>
  )
}

/** One label + value line of a hover readout. */
export function ReadoutLine({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 whitespace-nowrap font-mono text-[12px]">
      <span className="text-muted">{label}</span>
      <span className="font-bold">{value}</span>
    </div>
  )
}
