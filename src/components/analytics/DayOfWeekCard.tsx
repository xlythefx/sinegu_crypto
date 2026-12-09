import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { fmtSignedMoney } from '../../lib/format'
import { fmtAxisMoney, niceTicks } from '../../lib/chartTicks'
import type { DayOfWeekStat, Weekday } from '../../types/analytics'
import { WEEKDAYS, weekdayFigures } from '../../lib/analyticsFigures'
import { useElementWidth } from '../../hooks/useElementWidth'
import BarReadout from './BarReadout'
import CardHeader from './CardHeader'

// Drawn at the card's real pixel width (2026-12-09): a fixed 700-wide
// viewBox scaled down to a phone shrank every label to ~5px.
const H = 230
const TOP = 26
const BOTTOM = 30
const PLOT = H - TOP - BOTTOM
/** Room on the left for the value axis. */
const AXIS = 46

interface DayOfWeekCardProps {
  dayOfWeek: Record<Weekday, DayOfWeekStat>
  /** Bars after exchange fees (the "Profit shown" switch); the other basis in the hover. */
  afterFees?: boolean
}

/** "Performance by Day of Week" — signed bar chart, best/worst summary.
 *  Bars follow the "Profit shown" switch (after fees by default); hover one for
 *  all three figures. */
export default function DayOfWeekCard({ dayOfWeek, afterFees = false }: DayOfWeekCardProps) {
  const [hover, setHover] = useState<number | null>(null)

  const { days, best, worst, hasData } = weekdayFigures(dayOfWeek, afterFees)

  const [plotRef, width] = useElementWidth(600)
  const slot = Math.max(1, (width - AXIS) / WEEKDAYS.length)
  const barW = Math.min(46, slot * 0.6)
  const labelSize = slot >= 56 ? 11.5 : 10.5

  // The axis grows to round numbers around the bars, 0 always on it.
  const axis = niceTicks(Math.min(...days.map((d) => d.shown), 0), Math.max(...days.map((d) => d.shown), 0), 4)
  const yOf = (v: number) => TOP + ((axis.max - v) / (axis.max - axis.min)) * PLOT
  const zeroY = yOf(0)

  const hovered = hover !== null && days[hover].trades > 0 ? days[hover] : null
  const hoverX = hover !== null ? (AXIS + hover * slot + slot / 2) / width : 0

  return (
    <section
      className="rounded-card p-card border border-border bg-surface"
      data-aos="fade-up"
      data-aos-delay="100"
    >
      <CardHeader
        icon={CalendarDays}
        title="Performance by Day of Week"
        subtitle={`Identify which weekdays drive your edge · ${afterFees ? 'after fees' : 'before fees'}`}
        actions={
          <div className="flex gap-[22px] text-right max-[640px]:text-left">
            <div className="flex flex-col gap-px">
              <span className="text-[10.5px] font-extrabold tracking-[0.5px] text-faint uppercase">
                Best Day
              </span>
              <span className="text-[13.5px] font-extrabold text-green">
                {hasData ? best.day : '—'}
              </span>
              <span className="font-mono text-[11.5px] text-muted font-bold">
                {hasData ? fmtSignedMoney(best.shown, 0) : '—'}
              </span>
            </div>
            <div className="flex flex-col gap-px">
              <span className="text-[10.5px] font-extrabold tracking-[0.5px] text-faint uppercase">
                Worst Day
              </span>
              <span className="text-[13.5px] font-extrabold text-red">
                {hasData ? worst.day : '—'}
              </span>
              <span className="font-mono text-[11.5px] text-muted font-bold">
                {hasData ? fmtSignedMoney(worst.shown, 0) : '—'}
              </span>
            </div>
          </div>
        }
      />

      <div ref={plotRef} className="relative" onPointerLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${width} ${H}`} className="w-full block" style={{ height: H }}>
          {/* Value axis: layout, not figures (`data-axis`). */}
          <g data-axis="">
            {axis.ticks.map((t) => (
              <g key={t}>
                {t !== 0 && (
                  <line x1={AXIS} y1={yOf(t)} x2={width} y2={yOf(t)} stroke="var(--hair)" strokeWidth="1" />
                )}
                <text
                  x={AXIS - 8}
                  y={yOf(t) + 3.5}
                  textAnchor="end"
                  className="font-mono text-[10.5px] fill-muted"
                >
                  {fmtAxisMoney(t, axis.step)}
                </text>
              </g>
            ))}
          </g>
          <line
            x1={AXIS}
            y1={zeroY}
            x2={width}
            y2={zeroY}
            stroke="var(--muted)"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          {days.map((d, i) => {
            const cx = AXIS + i * slot + slot / 2
            const x = cx - barW / 2
            const y = d.shown >= 0 ? yOf(d.shown) : zeroY
            const h = Math.abs(yOf(d.shown) - zeroY)
            const pos = d.shown >= 0
            return (
              <g
                key={d.day}
                onPointerEnter={() => setHover(i)}
                className={d.trades > 0 ? 'cursor-help' : undefined}
              >
                <rect x={AXIS + i * slot} y={0} width={slot} height={H} fill="transparent" />
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={Math.max(h, 2)}
                  rx="5"
                  fill={pos ? 'var(--green)' : 'var(--red)'}
                  opacity={hover === null || hover === i ? 0.85 : 0.35}
                  className="transition-opacity duration-150"
                />
                {d.trades > 0 && (
                  <text
                    x={cx}
                    y={pos ? y - 8 : y + h + 14}
                    textAnchor="middle"
                    className={`font-mono font-bold ${pos ? 'fill-green' : 'fill-red'}`}
                    style={{ fontSize: labelSize }}
                  >
                    {fmtSignedMoney(d.shown, 0)}
                  </text>
                )}
                <text
                  x={cx}
                  y={H - 8}
                  textAnchor="middle"
                  className="font-mono text-[11.5px] font-semibold fill-muted tracking-[0.5px]"
                >
                  {d.day}
                </text>
              </g>
            )
          })}
        </svg>

        {hovered && (
          <BarReadout
            xFrac={hoverX}
            title={`${hovered.day} · ${hovered.trades} trade${hovered.trades === 1 ? '' : 's'}`}
            gross={hovered.pnl}
            net={hovered.pnlNet}
          />
        )}
      </div>
    </section>
  )
}
