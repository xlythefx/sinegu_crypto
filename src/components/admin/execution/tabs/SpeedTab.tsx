import { useMemo, useState } from 'react'
import { BarChart3, FlaskConical, ScatterChart } from 'lucide-react'
import { InsightCard, EmptyNote } from '../../insights/parts'
import SpeedScatter from './SpeedScatter'
import SpreadChart from './SpreadChart'
import { BasisSwitch, MeasuredNote, NoFillList, RoleLegend, TabBar, TabControl } from './parts'
import { BASIS_WORDS, shareWords } from './constants'
import { daySpan, fmtMs, fmtPctOfBps, fmtUsdShort, slipWords } from '../../../../lib/execution'
import {
  FIT_MAX_MS,
  FIT_MIN_FILLS,
  fasterSaving,
  measuredFrom,
  slipDistribution,
  speedFit,
  speedPoints,
  type SlipBasis,
} from '../../../../lib/executionFills'
import type { ExecutionFill, ExecutionRole } from '../../../../types/execution'

const ROLES: ExecutionRole[] = ['master', 'submaster', 'customer', 'staff']

interface Props {
  fills: ExecutionFill[]
  basis: SlipBasis
  onBasis: (b: SlipBasis) => void
  from: string
  to: string
}

/**
 * Speed vs price (2026-12-15): does a slower fill get a worse price? Every
 * fill as a dot with the trend, a slider for "what if every order filled N ms
 * sooner" in dollars, and the spread of prices (the typical fill, 1 in 10,
 * 1 in 100), because an average hides the bad fills.
 */
export default function SpeedTab({ fills, basis, onBasis, from, to }: Props) {
  const points = useMemo(() => speedPoints(fills, basis), [fills, basis])
  const fit = useMemo(() => speedFit(points), [points])
  const dist = useMemo(() => slipDistribution(points.map((p) => p.bps)), [points])
  const roles = ROLES.filter((r) => points.some((p) => p.role === r))
  const start = useMemo(() => measuredFrom(fills, basis, from), [fills, basis, from])

  return (
    <>
      <TabBar>
        <TabControl label="Measure against">
          <BasisSwitch value={basis} onChange={onBasis} />
        </TabControl>
        <RoleLegend roles={roles} />
      </TabBar>

      {fills.length === 0 ? (
        <NoFillList />
      ) : points.length === 0 ? (
        <EmptyNote>
          No fill in this view has a price {basis === 'arrival' ? 'on arrival (recorded from 13 Dec 2026)' : 'to measure'}.
        </EmptyNote>
      ) : (
        <>
          <MeasuredNote fills={fills} basis={basis} from={from} start={start} onBasis={onBasis} />
          <div className="mb-4">
            <InsightCard
              icon={ScatterChart}
              title="Speed against price"
              subtitle={`Each dot is one fill: time after the alert reached us, and its price against ${BASIS_WORDS[basis]}. Bigger dot = bigger order.`}
            >
              <SpeedScatter points={points} fit={fit} />
              <p className="mt-2 text-[12px] leading-relaxed text-muted">
                The line is the trend ({fit.clear ? 'clear' : 'dashed: not clear, could be chance'}), measured on fills
                up to {fmtMs(FIT_MAX_MS)}. Times are on a stretched scale so 100 ms and 2 s both have room. Hover a dot
                for the fill; click it to open the signal.
              </p>
            </InsightCard>
          </div>
          <div className="mb-4 grid grid-cols-2 items-start gap-4 max-[1100px]:grid-cols-1">
            <FasterCard points={points} fit={fit} from={start} to={to} basis={basis} />
            <InsightCard icon={BarChart3} title="How spread out the prices are" subtitle="How many fills at each price difference">
              <SpreadChart dist={dist} />
              <SpreadWords dist={dist} basis={basis} />
            </InsightCard>
          </div>
        </>
      )}
    </>
  )
}

function FasterCard({
  points,
  fit,
  from,
  to,
  basis,
}: {
  points: ReturnType<typeof speedPoints>
  fit: ReturnType<typeof speedFit>
  from: string
  to: string
  basis: SlipBasis
}) {
  const [faster, setFaster] = useState(100)
  const saving = fasterSaving(points, fit, faster)
  const days = daySpan(from, to)
  const month = (usd: number) => (usd / days) * 30
  const per100 = fit.perHundredMs
  const slowerWorse = per100 !== null && per100 > 0
  // Green only for a saving the data is sure of; a trend inside the noise is greyed.
  const sure = fit.clear && slowerWorse && saving.usd > 0.005
  const tone = fit.clear ? '' : 'text-muted'

  let verdict: string
  if (fit.n < FIT_MIN_FILLS || per100 === null) {
    verdict = `Only ${fit.n} fills with a time and a price: too few to see a link. Pick a longer date range.`
  } else if (!fit.clear) {
    verdict = `No clear link in this view: slower fills got about the same prices as faster ones (each extra 100 ms: ${
      per100 >= 0 ? '+' : '−'
    }${fmtPctOfBps(per100, 3)}, within the noise). The figures below follow the trend line anyway, but their range runs through $0: the real saving could be nothing.`
  } else if (!slowerWorse) {
    verdict = `Slower fills got slightly better prices here (each extra 100 ms: ${fmtPctOfBps(per100, 3)} better), often the market coming back after a jump. Being faster would not have saved money.`
  } else {
    verdict = `Slower fills got worse prices: each extra 100 ms went with ${fmtPctOfBps(per100, 3)} more against ${BASIS_WORDS[basis]}.`
  }

  return (
    <InsightCard icon={FlaskConical} title="What if orders filled faster?" subtitle="An estimate from the trend, in dollars">
      <p className="text-[13px] leading-relaxed">{verdict}</p>

      <label className="mt-4 block">
        <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[12.5px]">
          <span className="text-muted">Every order fills sooner by</span>
          <span className="font-mono text-[15px] font-bold text-accent">{fmtMs(faster)}</span>
        </div>
        <input
          type="range"
          min={0}
          max={500}
          step={25}
          value={faster}
          onChange={(e) => setFaster(Number(e.target.value))}
          className="w-full cursor-pointer accent-[var(--accent)]"
          aria-label="How many milliseconds sooner"
        />
        <div className="mt-0.5 flex justify-between font-mono text-[10.5px] text-faint" data-axis="">
          <span>0 ms</span>
          <span>250 ms</span>
          <span>500 ms</span>
        </div>
      </label>

      <div className="mt-4 grid grid-cols-3 gap-2.5 max-[560px]:grid-cols-1">
        <Figure
          label="Saved in this view"
          value={signedUsd(saving.usd)}
          sub={`likely ${signedUsd(saving.low)} to ${signedUsd(saving.high)} · ${saving.fills.toLocaleString()} fills`}
          good={sure}
          tone={tone}
        />
        <Figure
          label="About per month"
          value={signedUsd(month(saving.usd))}
          sub={`likely ${signedUsd(month(saving.low))} to ${signedUsd(month(saving.high))} · from ${days} ${
            days === 1 ? 'day' : 'days'
          }`}
          good={sure}
          tone={tone}
        />
        <Figure
          label="What they cost"
          value={`${saving.actualUsd < 0 ? '−' : ''}${fmtUsdShort(saving.actualUsd)}`}
          sub={`against ${BASIS_WORDS[basis]}`}
        />
      </div>
      <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
        A plus means money saved, a minus that being faster would have cost. "Likely" is the range the data allows
        (95% sure). This follows the trend line: it shows that slower fills went with other prices, not that the
        delay caused it. Each fill is moved sooner by the amount on the slider, never below 0 ms.
      </p>
    </InsightCard>
  )
}

/** "+$1.20" saved, "−$0.40" cost, "$0.00" for under half a cent. */
function signedUsd(usd: number): string {
  if (Math.abs(usd) < 0.005) return '$0.00'
  return `${usd > 0 ? '+' : '−'}${fmtUsdShort(usd)}`
}

function Figure({
  label,
  value,
  sub,
  good,
  tone = '',
}: {
  label: string
  value: string
  sub: string
  good?: boolean
  tone?: string
}) {
  return (
    <div className="rounded-row border border-border bg-surface2 px-3.5 py-3">
      <div className="text-[11.5px] text-muted">{label}</div>
      <div className={`font-display text-[20px] font-extrabold leading-tight ${good ? 'text-green' : tone}`}>{value}</div>
      <div className="mt-0.5 text-[11px] text-faint">{sub}</div>
    </div>
  )
}

function SpreadWords({ dist, basis }: { dist: ReturnType<typeof slipDistribution>; basis: SlipBasis }) {
  if (dist.n === 0) return null
  const what = BASIS_WORDS[basis]
  return (
    <ul className="mt-3 flex flex-col gap-1.5 text-[12.5px] leading-relaxed text-muted">
      <li>
        <b className="text-text">Typical fill:</b> {slipWords(dist.p50)} than {what} (half did better, half worse).
      </li>
      {dist.p90 !== null && (
        <li>
          <b className="text-text">1 in 10 fills</b> was {dist.p90 > 0 ? `more than ${fmtPctOfBps(dist.p90)} worse` : 'at or better than it'}.
          {dist.p99 !== null && dist.p99 > 0 && (
            <>
              {' '}
              <b className="text-text">1 in 100</b>: more than {fmtPctOfBps(dist.p99)} worse.
            </>
          )}
        </li>
      )}
      <li>
        <b className="text-text">{shareWords(dist.atOrBetter)}</b> of fills were at or better than {what}.
        {dist.below + dist.above > 0 && ` The most extreme 1% on each side (${dist.below + dist.above} fills) are counted but not drawn.`}
      </li>
    </ul>
  )
}
