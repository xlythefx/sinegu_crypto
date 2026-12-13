import { Scale } from 'lucide-react'
import { InsightCard } from '../../insights/parts'
import { niceTicks } from '../../../../lib/chartTicks'
import {
  SAME_BPS,
  TONE_TEXT,
  fmtAxisPctOfBps,
  fmtUsdShort,
  slipTone,
  slipWords,
  splitSentence,
} from '../../../../lib/execution'
import type { ExecutionSplit, ExecutionSummary } from '../../../../types/execution'

interface Row {
  key: string
  label: string
  note: string
  bps: number
  usd: number | null
  /** Where the bar starts and ends on the scale, in bp (a waterfall). */
  from: number
  to: number
  total?: boolean
}

/** "· $350 lost", "· $12 saved", nothing for no amount. */
function money(usd: number | null): string {
  if (usd === null || Math.abs(usd) < 0.005) return ''
  return ` · ${fmtUsdShort(usd)} ${usd > 0 ? 'lost' : 'saved'}`
}

/**
 * Where the price difference against the alert comes from, as a waterfall:
 * how far the market had already moved before the alert reached us
 * (TradingView's delay), then our own part from that price to our fill; the
 * two add up to the whole. Only fills with Binance's price on arrival can be
 * split (signals from 13 Dec 2026 on); before any exist, the whole
 * difference is shown alone.
 */
export default function PriceSplitCard({ split, summary }: { split: ExecutionSplit | undefined; summary: ExecutionSummary }) {
  const ready =
    split && split.fills > 0 && split.total_bps !== null && split.before_bps !== null && split.ours_bps !== null

  const rows: Row[] = ready
    ? [
        {
          key: 'before',
          label: 'Before the alert reached us',
          note: 'TradingView’s delay: the market moved while the alert travelled to us.',
          bps: split.before_bps as number,
          usd: split.before_usd,
          from: 0,
          to: split.before_bps as number,
        },
        {
          key: 'ours',
          label: 'Our own part',
          note: 'From Binance’s price when the alert arrived to the price we got.',
          bps: split.ours_bps as number,
          usd: split.ours_usd,
          from: split.before_bps as number,
          to: (split.before_bps as number) + (split.ours_bps as number),
        },
        {
          key: 'total',
          label: 'In all, against the alert’s price',
          note: '',
          bps: split.total_bps as number,
          usd: split.total_usd,
          from: 0,
          to: split.total_bps as number,
          total: true,
        },
      ]
    : summary.slip_signal_bps !== null
      ? [
          {
            key: 'total',
            label: 'Against the alert’s price',
            note: '',
            bps: summary.slip_signal_bps,
            usd: summary.cost_signal_usd,
            from: 0,
            to: summary.slip_signal_bps,
            total: true,
          },
        ]
      : []

  const ends = rows.flatMap((r) => [r.from, r.to])
  const axis = niceTicks(Math.min(0, ...ends), Math.max(SAME_BPS, ...ends), 4)
  const range = axis.max - axis.min || 1
  const pos = (v: number) => ((v - axis.min) / range) * 100
  const sentence = splitSentence(split)

  return (
    <InsightCard icon={Scale} title="Where the price difference comes from" subtitle="Our fills against the price in the alert">
      {rows.length === 0 ? (
        <p className="text-[13px] text-muted">No prices to compare in this view.</p>
      ) : (
        <>
          <div className="flex flex-col gap-3.5">
            {rows.map((r) => {
              const tone = slipTone(r.to - r.from)
              const fill = tone === 'bad' ? 'var(--red)' : tone === 'good' ? 'var(--green)' : 'var(--muted)'
              return (
                <div key={r.key}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className={`text-[13px] ${r.total ? 'font-bold' : 'font-semibold'}`}>{r.label}</span>
                    <span className={`flex-none font-mono text-[12.5px] font-bold ${TONE_TEXT[slipTone(r.bps)]}`}>
                      {slipWords(r.bps)}
                      <span className="font-normal text-muted">{money(r.usd)}</span>
                    </span>
                  </div>
                  <div className="relative mt-1.5 h-3.5 rounded-pill bg-surface2">
                    <div
                      className="absolute top-0 h-full rounded-pill"
                      style={{
                        left: `${pos(Math.min(r.from, r.to))}%`,
                        width: `${Math.max(0.8, Math.abs(pos(r.to) - pos(r.from)))}%`,
                        background: fill,
                        opacity: r.total ? 1 : 0.8,
                      }}
                    />
                    <div
                      className="absolute -top-1 h-[22px] border-l border-dashed border-border"
                      style={{ left: `${pos(0)}%` }}
                    />
                  </div>
                  {r.note && <div className="mt-1 text-[11.5px] text-muted">{r.note}</div>}
                </div>
              )
            })}
          </div>
          <div className="relative mt-2 h-4 font-mono text-[10.5px] text-muted" data-axis="">
            {axis.ticks.map((t, i) => (
              <span
                key={t}
                className={`absolute whitespace-nowrap ${i === 0 ? '' : i === axis.ticks.length - 1 ? '-translate-x-full' : '-translate-x-1/2'}`}
                style={{ left: `${pos(t)}%` }}
              >
                {fmtAxisPctOfBps(t)}
              </span>
            ))}
          </div>

          <p className="mt-3 rounded-row bg-surface2 px-3.5 py-2.5 text-[12.5px] leading-relaxed">
            {sentence ??
              'The split starts with signals from 13 Dec 2026: from then on the bot notes Binance’s price the moment each signal arrives, so this card can show how much of the difference is TradingView’s delay and how much is ours.'}
          </p>
          {ready && split.fills < summary.fills && (
            <p className="mt-2 text-[11.5px] text-muted">
              Split measured on {split.fills} of {summary.fills} fills ({split.signals}{' '}
              {split.signals === 1 ? 'signal' : 'signals'}): the ones with Binance’s price on arrival. The rest of the
              page uses every fill.
            </p>
          )}
        </>
      )}
    </InsightCard>
  )
}
