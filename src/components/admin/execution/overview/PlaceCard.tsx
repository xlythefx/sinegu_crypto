import { ListOrdered } from 'lucide-react'
import { InsightCard, EmptyNote } from '../../insights/parts'
import Columns, { ReadoutLine } from './Columns'
import {
  TONE_TEXT,
  fmtAxisPctOfBps,
  fmtMs,
  fmtPctOfBps,
  placeSentence,
  slipTone,
  slipWords,
} from '../../../../lib/execution'
import type { ExecutionPlace } from '../../../../types/execution'

/**
 * Does being later in line cost more? Every account's price against the
 * alert, by the order the accounts were filled in on each signal (1st = the
 * first account filled).
 */
export default function PlaceCard({ places }: { places: ExecutionPlace[] }) {
  const sentence = placeSentence(places)

  return (
    <InsightCard
      icon={ListOrdered}
      title="Does being later in line cost more?"
      subtitle="Price against the alert, by the order accounts were filled in, on signals several accounts traded"
    >
      {places.length === 0 ? (
        <EmptyNote>No fills in this view.</EmptyNote>
      ) : (
        <>
          <Columns
            label="Price against the alert by place in line"
            axisLabel={fmtAxisPctOfBps}
            items={places.map((p) => ({
              key: String(p.place),
              label: p.place === 6 ? '6th+' : p.label,
              sub: `${p.fills} fills`,
              value: p.slip_signal_bps,
              top: p.slip_signal_bps !== null ? fmtPctOfBps(p.slip_signal_bps) : undefined,
            }))}
            readout={(i) => {
              const p = places[i]
              return (
                <div className="flex flex-col gap-0.5">
                  <div className="mb-0.5 whitespace-nowrap font-mono text-[10.5px] text-muted">
                    {p.label} in line · {p.fills} fills
                  </div>
                  <ReadoutLine
                    label="Vs the alert"
                    value={<span className={TONE_TEXT[slipTone(p.slip_signal_bps)]}>{slipWords(p.slip_signal_bps)}</span>}
                  />
                  {p.slip_arrival_bps !== null && (
                    <ReadoutLine
                      label="Our own part"
                      value={<span className={TONE_TEXT[slipTone(p.slip_arrival_bps)]}>{slipWords(p.slip_arrival_bps)}</span>}
                    />
                  )}
                  {p.customers_gap_bps !== null && (
                    <ReadoutLine
                      label="Customers vs master"
                      value={<span className={TONE_TEXT[slipTone(p.customers_gap_bps)]}>{slipWords(p.customers_gap_bps)}</span>}
                    />
                  )}
                  <ReadoutLine label="Typical fill" value={fmtMs(p.first_fill_ms)} />
                </div>
              )
            }}
          />
          <p className="mt-2 rounded-row bg-surface2 px-3.5 py-2.5 text-[12.5px] leading-relaxed">
            {sentence ?? 'Not enough fills in later places to compare yet.'} The master’s order leaves first, so it is
            usually 1st.
          </p>
        </>
      )}
    </InsightCard>
  )
}
