import { useMemo, useState, type PointerEvent } from 'react'
import { AlertTriangle, Dices, Wallet } from 'lucide-react'
import { InsightCard } from '../../insights/parts'
import { Segmented, type SegmentedOption } from '../../../ui/filters'
import { BasisSwitch, HoverBox, MeasuredNote, NoFillList, TabBar, TabControl } from './parts'
import { BASIS_WORDS } from './constants'
import { niceTicks } from '../../../../lib/chartTicks'
import { fmtAxisUsd, fmtUsdShort } from '../../../../lib/execution'
import {
  FORECAST_MIN_DAYS,
  FORECAST_RUNS,
  HORIZONS,
  chanceAtLeast,
  dailyCosts,
  forecastCost,
  type Forecast,
  type Horizon,
} from '../../../../lib/executionForecast'
import { measuredFrom, thinBasis, type SlipBasis } from '../../../../lib/executionFills'
import { useElementWidth } from '../../../../hooks/useElementWidth'
import type { ExecutionFill } from '../../../../types/execution'

const HORIZON_OPTIONS: SegmentedOption<`${Horizon}`>[] = HORIZONS.map((h) => ({
  value: `${h}` as `${Horizon}`,
  label: h === 7 ? 'Next week' : h === 30 ? 'Next 30 days' : 'Next 90 days',
}))

/** "$42" or "−$3.10" (saved). */
const money = (usd: number) => `${usd < 0 ? '−' : ''}${fmtUsdShort(usd)}`
const pct = (share: number) => (share >= 0.995 ? 'almost certain' : share <= 0.005 ? 'under 1%' : `${Math.round(share * 100)}%`)

interface Props {
  fills: ExecutionFill[]
  basis: SlipBasis
  onBasis: (b: SlipBasis) => void
  from: string
  to: string
}

/**
 * The forecast (2026-12-15, Monte Carlo): what the price difference on our
 * fills is likely to cost over the coming days, as a range. Built from the
 * days in view, so the page's filters (coin, who, side…) apply to it too.
 */
export default function ForecastTab({ fills, basis, onBasis, from, to }: Props) {
  const [horizon, setHorizon] = useState<Horizon>(30)
  const [volume, setVolume] = useState(1)
  // Days before the basis has a price are missing data, not $0 days.
  const start = useMemo(() => measuredFrom(fills, basis, from), [fills, basis, from])
  const daily = useMemo(() => dailyCosts(fills, start, to, basis), [fills, start, to, basis])
  const forecast = useMemo(() => forecastCost(daily, horizon, { volume }), [daily, horizon, volume])
  const past = daily.reduce((s, v) => s + v, 0)

  return (
    <>
      <TabBar>
        <TabControl label="Look ahead">
          <Segmented
            size="sm"
            value={`${horizon}` as `${Horizon}`}
            onChange={(v) => setHorizon(Number(v) as Horizon)}
            options={HORIZON_OPTIONS}
            ariaLabel="How far ahead"
          />
        </TabControl>
        <TabControl label="Measure against">
          <BasisSwitch value={basis} onChange={onBasis} />
        </TabControl>
        <label className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.6px] text-muted">Volume</span>
          <input
            type="range"
            min={0.5}
            max={5}
            step={0.5}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="w-32 cursor-pointer accent-[var(--accent)]"
            aria-label="Trading volume compared with now"
          />
          <span className="font-mono text-[13px] font-bold text-accent">×{volume}</span>
        </label>
      </TabBar>

      {fills.length === 0 ? (
        <NoFillList />
      ) : !forecast ? null : (
        <>
          <MeasuredNote fills={fills} basis={basis} from={from} start={start} onBasis={onBasis} />
          {daily.length < FORECAST_MIN_DAYS && !thinBasis(fills, basis) && (
            <p className="mb-4 flex items-start gap-2 rounded-row border border-[color-mix(in_srgb,var(--accent)_35%,transparent)] bg-accent-soft px-3.5 py-2.5 text-[12.5px] text-text">
              <AlertTriangle size={15} className="mt-0.5 flex-none text-accent" />
              Only {daily.length} {daily.length === 1 ? 'day' : 'days'} to draw from: the range is a rough one.{' '}
              {start > from
                ? '“Against the alert” has more days behind it.'
                : 'Pick “Last 30 days” or longer for a steadier forecast.'}
            </p>
          )}

          <Headline forecast={forecast} basis={basis} volume={volume} />

          <div className="mb-4 grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-start gap-4 max-[1100px]:grid-cols-1">
            <InsightCard
              icon={Dices}
              title="The likely range, day by day"
              subtitle={`Running total over the ${horizon === 7 ? 'next week' : `next ${horizon} days`}, from ${FORECAST_RUNS.toLocaleString()} simulated futures`}
            >
              <FanChart forecast={forecast} />
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-muted">
                <Swatch opacity={0.16} /> 9 in 10 futures
                <Swatch opacity={0.34} /> Half of them
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0.5 w-5 bg-accent" aria-hidden="true" /> Most likely
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-0 w-5 border-t border-dashed border-muted" aria-hidden="true" /> Plain average
                </span>
              </div>
            </InsightCard>
            <ChanceCard forecast={forecast} />
          </div>

          <InsightCard icon={Wallet} title="How this is worked out" subtitle="A Monte Carlo simulation, in plain words">
            <ol className="list-decimal space-y-1.5 pl-4 text-[12.5px] leading-relaxed text-muted">
              <li>
                Take the {forecast.sourceDays} UTC days {start > from ? 'measured' : 'in view'} ({forecast.activeDays} had fills; quiet days count as $0).
                Each day’s price difference against {BASIS_WORDS[basis]} is added up in dollars. Together they{' '}
                {past >= 0 ? 'cost' : 'saved'} <b className="text-text">{money(Math.abs(past))}</b>.
              </li>
              <li>
                Pick {horizon} of those days at random (the same day may come up twice) and add them: one possible future.
                {volume !== 1 && ` Each day is multiplied by ${volume}, as if ${volume}× as much were traded at the same prices.`}
              </li>
              <li>
                Do it {FORECAST_RUNS.toLocaleString()} times. The middle of all those totals is “most likely”; 9 in 10 of
                them fall in the shaded band.
              </li>
            </ol>
            <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
              It assumes the coming days look like the past ones: same coins, sizes and market. A new coin, a big
              change in size, or a wild market day the past did not have will move the real figure outside the range.
              The page’s filters apply: pick one coin, or customers only, to forecast just that.
            </p>
          </InsightCard>
        </>
      )}
    </>
  )
}

function Swatch({ opacity }: { opacity: number }) {
  return (
    <span className="inline-flex items-center">
      <span className="h-3 w-5 rounded-[3px]" style={{ background: 'var(--accent)', opacity }} aria-hidden="true" />
    </span>
  )
}

function Headline({ forecast, basis, volume }: { forecast: Forecast; basis: SlipBasis; volume: number }) {
  const f = forecast.final
  const span = forecast.horizon === 7 ? 'next week' : `next ${forecast.horizon} days`
  const saving = f.p50 < 0
  return (
    <section className="mb-4 rounded-card border border-border bg-surface p-card" aria-label="The forecast in short">
      <div className="grid grid-cols-3 gap-2.5 max-[900px]:grid-cols-1">
        <Stat
          figure={money(f.p50)}
          tone={saving ? 'text-green' : f.p50 > 0.005 ? 'text-red' : ''}
          text={`most likely ${saving ? 'saved' : 'lost'} to price differences over the ${span}, against ${BASIS_WORDS[basis]}${
            volume !== 1 ? ` at ×${volume} volume` : ''
          }.`}
        />
        <Stat figure={`${money(f.p5)} – ${money(f.p95)}`} text="the range 9 in 10 simulated futures fall in." />
        <Stat
          figure={money(f.p95)}
          tone={f.p95 > 0.005 ? 'text-red' : ''}
          text={`a bad stretch: only 1 in 20 futures ${f.p95 >= 0 ? 'cost more' : 'save less'} than this.`}
        />
      </div>
    </section>
  )
}

function Stat({ figure, text, tone = '' }: { figure: string; text: string; tone?: string }) {
  return (
    <div className="rounded-row border border-border bg-surface2 px-4 py-3.5">
      <div className={`font-display text-[22px] font-extrabold leading-tight ${tone}`}>{figure}</div>
      <div className="mt-1 text-[12.5px] leading-relaxed text-muted">{text}</div>
    </div>
  )
}

function ChanceCard({ forecast }: { forecast: Forecast }) {
  const suggested = Math.max(1, Math.round(Math.abs(forecast.final.p75)))
  // null = not typed yet: the suggestion (the 3-in-4 mark) stands in.
  const [threshold, setThreshold] = useState<string | null>(null)
  const value = threshold === null ? suggested : Number(threshold || 0)
  const chance = Number.isFinite(value) ? chanceAtLeast(forecast.finals, value) : 0
  const span = forecast.horizon === 7 ? 'the next week' : `the next ${forecast.horizon} days`
  const steps = [0, Math.round(forecast.final.p50), Math.round(forecast.final.p95)].filter(
    (v, i, all) => all.indexOf(v) === i,
  )

  return (
    <InsightCard icon={Dices} title="What are the chances?" subtitle="Type an amount">
      <label className="block text-[12.5px] text-muted">
        Chance that {span} cost at least
        <div className="mt-1.5 flex items-center gap-2">
          <span className="font-mono text-[15px] text-muted">$</span>
          <input
            type="number"
            inputMode="decimal"
            value={threshold ?? suggested}
            onChange={(e) => setThreshold(e.target.value)}
            className="h-10 w-full rounded-field border border-border bg-surface2 px-3 font-mono text-[15px] text-text outline-none focus:border-accent"
            aria-label="Amount in dollars"
          />
        </div>
      </label>
      <div className="mt-4 rounded-row border border-border bg-surface2 px-4 py-3.5 text-center">
        <div className="font-display text-[30px] font-extrabold leading-tight text-accent">{pct(chance)}</div>
        <div className="mt-0.5 text-[12px] text-muted">
          of {forecast.runs.toLocaleString()} futures reached {money(value)}
        </div>
      </div>
      <ul className="mt-3 flex flex-col gap-1 text-[12px] text-muted">
        {steps.map((v) => (
          <li key={v} className="flex justify-between gap-3">
            <span>At least {money(v)}</span>
            <span className="font-mono text-text">{pct(chanceAtLeast(forecast.finals, v))}</span>
          </li>
        ))}
      </ul>
    </InsightCard>
  )
}

const H = 280
const TOP = 12
const BOTTOM = 28
const AXIS = 58
const RIGHT = 12
const PLOT = H - TOP - BOTTOM

/** The running total's range for each future day: bands, the middle line and the plain average. */
function FanChart({ forecast }: { forecast: Forecast }) {
  const [ref, width] = useElementWidth(720)
  const [hover, setHover] = useState<number | null>(null)
  const bands = forecast.bands
  const n = bands.length
  const lo = Math.min(0, ...bands.map((b) => b.p5), forecast.average)
  const hi = Math.max(0, ...bands.map((b) => b.p95), forecast.average)
  const axis = niceTicks(lo, hi, 5)
  const plotW = Math.max(1, width - AXIS - RIGHT)
  const xOf = (day: number) => AXIS + (n === 1 ? plotW / 2 : ((day - 1) / (n - 1)) * plotW)
  const yOf = (v: number) => TOP + ((axis.max - v) / (axis.max - axis.min || 1)) * PLOT

  const area = (top: (i: number) => number, bottom: (i: number) => number) => {
    let d = ''
    bands.forEach((b, i) => (d += `${i ? 'L' : 'M'}${xOf(b.day).toFixed(1)},${yOf(top(i)).toFixed(1)}`))
    for (let i = n - 1; i >= 0; i--) d += `L${xOf(bands[i].day).toFixed(1)},${yOf(bottom(i)).toFixed(1)}`
    return `${d}Z`
  }
  const line = bands.map((b, i) => `${i ? 'L' : 'M'}${xOf(b.day).toFixed(1)},${yOf(b.p50).toFixed(1)}`).join('')
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(plotW / 70))))
  // Day 1, round steps, and the last day; a step too close to either end is dropped.
  const xLabels = bands.filter(
    (b) => b.day === 1 || b.day === n || (b.day % every === 0 && b.day - 1 >= every * 0.75 && n - b.day >= every * 0.75),
  )

  const track = (e: PointerEvent<HTMLDivElement>) => {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left
    const i = Math.round(((x - AXIS) / plotW) * (n - 1))
    setHover(Math.min(n - 1, Math.max(0, i)))
  }
  const hb = hover !== null ? bands[hover] : null

  return (
    <div ref={ref} className="relative w-full">
      <div className="relative touch-pan-y" onPointerMove={track} onPointerLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${width} ${H}`} className="block w-full" style={{ height: H }} role="img" aria-label="Forecast range day by day">
          <g data-axis="">
            {axis.ticks.map((t) => (
              <g key={t}>
                <line x1={AXIS} y1={yOf(t)} x2={width - RIGHT} y2={yOf(t)} stroke={t === 0 ? 'var(--border)' : 'var(--hair)'} strokeDasharray={t === 0 ? '4 4' : undefined} />
                <text x={AXIS - 8} y={yOf(t) + 3.5} textAnchor="end" className="fill-muted font-mono text-[10.5px]">
                  {fmtAxisUsd(t)}
                </text>
              </g>
            ))}
            {xLabels.map((b) => (
              <text
                key={b.day}
                x={xOf(b.day)}
                y={H - 8}
                textAnchor={b.day === 1 && n > 1 ? 'start' : b.day === n && n > 1 ? 'end' : 'middle'}
                className="fill-muted font-mono text-[10.5px]"
              >
                Day {b.day}
              </text>
            ))}
          </g>
          <path d={area((i) => bands[i].p95, (i) => bands[i].p5)} fill="var(--accent)" opacity="0.16" />
          <path d={area((i) => bands[i].p75, (i) => bands[i].p25)} fill="var(--accent)" opacity="0.34" />
          <line
            x1={xOf(1)}
            y1={yOf(forecast.average / n)}
            x2={xOf(n)}
            y2={yOf(forecast.average)}
            stroke="var(--muted)"
            strokeWidth="1.3"
            strokeDasharray="5 4"
          />
          <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2.4" />
          {hb && <line x1={xOf(hb.day)} y1={TOP} x2={xOf(hb.day)} y2={TOP + PLOT} stroke="var(--text)" opacity="0.25" />}
        </svg>
        {hb && (
          <HoverBox x={xOf(hb.day)} width={width}>
            <div className="font-mono text-[10.5px] text-muted">After day {hb.day}</div>
            <div className="mt-0.5">
              Most likely <b>{money(hb.p50)}</b>
            </div>
            <div className="text-[11.5px] text-muted">
              Half: {money(hb.p25)} – {money(hb.p75)}
            </div>
            <div className="text-[11.5px] text-muted">
              9 in 10: {money(hb.p5)} – {money(hb.p95)}
            </div>
          </HoverBox>
        )}
      </div>
    </div>
  )
}
