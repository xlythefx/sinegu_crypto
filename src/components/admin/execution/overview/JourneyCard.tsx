import { Route } from 'lucide-react'
import { InsightCard, BarRow, EmptyNote } from '../../insights/parts'
import { seriesColor } from '../../../../lib/chart'
import { JOURNEY_STRETCH, fmtMs, journeyStops, type JourneyKey } from '../../../../lib/execution'
import type { ExecutionSpeedBucket, ExecutionSummary } from '../../../../types/execution'

/** One colour per stretch, named by the stop it ends at. */
const STRETCH_COLOR: Record<JourneyKey, string> = {
  fired: 'var(--muted)',
  arrived: 'var(--muted)',
  first_order: seriesColor('journey-prepare', 0),
  last_order: seriesColor('journey-leave', 1),
  fill: seriesColor('journey-fill', 2),
  last_fill: seriesColor('journey-last', 3),
}

/** "1.31 s before", "time 0", "+190 ms". */
function at(ms: number): string {
  if (ms < 0) return `${fmtMs(-ms)} before`
  if (ms === 0) return 'time 0'
  return `+${fmtMs(ms)}`
}

/**
 * A typical signal, laid out in time: the alert on its way from TradingView
 * (when the alert says when it fired), then the orders leaving and Binance
 * filling them. One bar to scale, so it shows at a glance whose part of the
 * wait is the long one; then how fast every account filled.
 */
export default function JourneyCard({
  summary,
  buckets,
}: {
  summary: ExecutionSummary
  buckets: ExecutionSpeedBucket[] | undefined
}) {
  const stops = journeyStops(summary)
  const start = stops[0]?.ms ?? 0
  const end = stops[stops.length - 1]?.ms ?? 0
  const span = end - start || 1
  const stretches = stops.slice(1).map((stop, i) => ({ stop, from: stops[i].ms, to: stop.ms }))
  const transit = summary.transit_ms
  const totalFills = (buckets ?? []).reduce((n, b) => n + b.fills, 0)
  const maxBucket = Math.max(0, ...(buckets ?? []).map((b) => b.fills))

  return (
    <InsightCard icon={Route} title="A signal’s journey" subtitle="A typical signal, from the alert to the last fill">
      {stretches.length === 0 ? (
        <EmptyNote>No times to show in this view.</EmptyNote>
      ) : (
        <>
          <div className="flex h-4 w-full overflow-hidden rounded-pill bg-surface2" role="img" aria-label="Time line of a typical signal">
            {stretches.map(({ stop, from, to }) => (
              <div
                key={stop.key}
                className="h-full border-r border-surface last:border-r-0"
                style={{ width: `${((to - from) / span) * 100}%`, minWidth: 3, background: STRETCH_COLOR[stop.key] }}
                title={`${JOURNEY_STRETCH[stop.key]}: ${fmtMs(to - from)}`}
              />
            ))}
          </div>
          <div className="relative mt-1.5 h-4 font-mono text-[10.5px] text-muted" data-axis="">
            <span className="absolute left-0">{at(start)}</span>
            {/* Right-aligned to the moment of arrival, so it never runs into the end label. */}
            {start < 0 && -start / span > 0.3 && (
              <span
                className="absolute -translate-x-full whitespace-nowrap pr-1.5"
                style={{ left: `${(-start / span) * 100}%` }}
              >
                reached us ↑
              </span>
            )}
            <span className="absolute right-0">{at(end)}</span>
          </div>

          <ol className="mt-3 flex flex-col">
            {stops.map((stop, i) => {
              const prev = i > 0 ? stops[i - 1] : null
              return (
                <li key={stop.key} className="flex gap-3 border-t border-hair py-2 first:border-t-0">
                  <span
                    className="mt-1 h-2.5 w-2.5 flex-none rounded-full"
                    style={{ background: prev ? STRETCH_COLOR[stop.key] : 'var(--text)' }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3 text-[13px]">
                      <span className="font-semibold">{stop.label}</span>
                      <span className="flex-none font-mono text-[12px] font-bold">{at(stop.ms)}</span>
                    </div>
                    {prev && (
                      <div className="text-[12px] text-muted">
                        {JOURNEY_STRETCH[stop.key]}: {fmtMs(stop.ms - prev.ms)}
                      </div>
                    )}
                  </div>
                </li>
              )
            })}
          </ol>

          <p className="mt-2 rounded-row bg-surface2 px-3.5 py-2.5 text-[12.5px] leading-relaxed">
            {transit !== null && summary.last_fill_ms !== null
              ? transit > summary.last_fill_ms
                ? `Most of the wait is before the alert reaches us: ${fmtMs(transit)} on its way from TradingView, then ${fmtMs(summary.last_fill_ms)} from its arrival to the last account filled.`
                : `The alert took ${fmtMs(transit)} to reach us; from there the last account was filled in ${fmtMs(summary.last_fill_ms)}.`
              : summary.last_fill_ms !== null
                ? `From the moment the alert reached us, the last account was filled in ${fmtMs(summary.last_fill_ms)} on a typical signal. How long the alert took to reach us is only known for alerts that say when they fired.`
                : 'Times run from the moment the alert reached us.'}
          </p>
        </>
      )}

      {buckets && totalFills > 0 && (
        <div className="mt-4">
          <div className="mb-2 text-[12.5px] font-semibold">How fast each account filled</div>
          <div className="flex flex-col gap-2">
            {buckets.map((b) => (
              <BarRow
                key={b.label}
                label={b.label}
                value={b.fills}
                max={maxBucket}
                display={`${b.fills} · ${Math.round((b.fills / totalFills) * 100)}%`}
              />
            ))}
          </div>
          <p className="mt-2 text-[11.5px] text-muted">
            After the alert reached us, by Binance’s clock: a few milliseconds either way are the two clocks.
          </p>
        </div>
      )}
    </InsightCard>
  )
}
