import { CalendarRange } from 'lucide-react'
import { InsightCard, EmptyNote } from '../../insights/parts'
import Columns, { ReadoutLine } from './Columns'
import { fmtShortDate } from '../../../../lib/format'
import {
  TONE_TEXT,
  fmtAxisUsd,
  fmtMs,
  fmtNotional,
  fmtPctOfBps,
  fmtUsdShort,
  slipTone,
  slipWords,
  weekRangeLabel,
} from '../../../../lib/execution'
import type { ExecutionWeek } from '../../../../types/execution'

/**
 * Week by week (Monday to Sunday, UTC): the dollars the price difference
 * against the alert cost, with the percentage above each column, so a
 * worse or better week stands out and the trend reads left to right.
 */
export default function WeeklyCard({ weeks }: { weeks: ExecutionWeek[] | undefined }) {
  const list = weeks ?? []
  const measured = list.filter((w) => w.fills > 0)

  return (
    <InsightCard icon={CalendarRange} title="Week by week" subtitle="Money lost against the alert’s price, Monday to Sunday (UTC)">
      {measured.length === 0 ? (
        <EmptyNote>No fills in this view.</EmptyNote>
      ) : (
        <>
          <Columns
            label="Money lost against the alert's price, per week"
            axisLabel={fmtAxisUsd}
            items={list.map((w) => ({
              key: w.week,
              label: fmtShortDate(w.from),
              sub: w.fills > 0 ? `${w.signals} signals` : 'no fills',
              value: w.fills > 0 ? (w.cost_signal_usd ?? 0) : null,
              top: w.slip_signal_bps !== null ? fmtPctOfBps(w.slip_signal_bps) : undefined,
            }))}
            readout={(i) => {
              const w = list[i]
              return (
                <div className="flex flex-col gap-0.5">
                  <div className="mb-0.5 whitespace-nowrap font-mono text-[10.5px] text-muted">
                    {weekRangeLabel(w.from, w.to)} (UTC) · {w.signals} signals · {w.fills} fills
                  </div>
                  {w.fills === 0 ? (
                    <ReadoutLine label="Nothing" value="no fills" />
                  ) : (
                    <>
                      <ReadoutLine label="Traded" value={fmtNotional(w.notional_usd)} />
                      <ReadoutLine
                        label="Vs the alert"
                        value={<span className={TONE_TEXT[slipTone(w.slip_signal_bps)]}>{slipWords(w.slip_signal_bps)}</span>}
                      />
                      <ReadoutLine
                        label="Cost"
                        value={w.cost_signal_usd === null ? '—' : `${fmtUsdShort(w.cost_signal_usd)} ${w.cost_signal_usd >= 0 ? 'lost' : 'saved'}`}
                      />
                      {w.slip_arrival_bps !== null && (
                        <ReadoutLine
                          label="Our own part"
                          value={<span className={TONE_TEXT[slipTone(w.slip_arrival_bps)]}>{slipWords(w.slip_arrival_bps)}</span>}
                        />
                      )}
                      <ReadoutLine
                        label="Customers vs master"
                        value={<span className={TONE_TEXT[slipTone(w.customers_gap_bps)]}>{slipWords(w.customers_gap_bps)}</span>}
                      />
                      <ReadoutLine label="Typical fill" value={fmtMs(w.first_fill_ms)} />
                      <ReadoutLine label="Last account" value={fmtMs(w.last_fill_ms)} />
                    </>
                  )}
                </div>
              )
            }}
          />
          <p className="mt-2 text-[11.5px] text-muted">
            The column is the dollars; the figure above it is how much worse than the alert’s price, on average. The first
            and last weeks may be cut short by the dates picked.
          </p>
        </>
      )}
    </InsightCard>
  )
}
