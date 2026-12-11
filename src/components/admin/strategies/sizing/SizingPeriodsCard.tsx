import { Ruler } from 'lucide-react'
import { fmtDateTimeUtc, fmtNum, fmtSignedMoney, fmtSignedPct } from '../../../../lib/format'
import { fmtSize, periodDays, type SizingSummary } from '../../../../lib/strategySizing'
import type { SizingChange, SizingPeriod } from '../../../../types/strategySizing'
import { WHAT_IF_COLOR, changeTitle } from './sizingShared'

export interface PeriodRow {
  period: SizingPeriod
  /** The change that started it (none for the first). */
  change: SizingChange | null
  stats: SizingSummary
}

const CARD = 'rounded-card border border-border bg-surface p-card'
const TH = 'px-3 py-2 text-left font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-faint whitespace-nowrap'
const TD = 'px-3 py-2.5 align-top font-mono text-[12.5px] whitespace-nowrap'

const tone = (v: number | null) => (v === null ? 'text-muted' : v < 0 ? 'text-red' : v > 0 ? 'text-green' : 'text-text')
const pctText = (v: number | null, dp = 2) => (v === null ? '—' : fmtSignedPct(v, dp))

function liveText(p: SizingPeriod): string {
  return `${fmtDateTimeUtc(p.from)} → ${p.to ? fmtDateTimeUtc(p.to) : 'now'}`
}

function sizeText(p: SizingPeriod): string {
  return `${fmtSize(p.base_size)}${p.max_size !== null ? ` · max ${fmtSize(p.max_size)}` : ''}`
}

/**
 * Every stretch at one size, newest first: when it was live, who changed it,
 * and what it made — the days' % added, after fees, plus the same closes at
 * the "what if" size. "Per close" is the fair comparison between stretches
 * of different lengths.
 */
export default function SizingPeriodsCard({ rows, whatIf }: { rows: PeriodRow[]; whatIf: number | null }) {
  const newestFirst = [...rows].reverse()
  return (
    <section className={CARD} data-aos="fade-up">
      <div className="mb-3.5 flex items-center gap-2.5">
        <span className="grid h-7 w-7 flex-none place-items-center rounded-[9px] border border-accent-line bg-accent-soft text-accent">
          <Ruler size={16} />
        </span>
        <div>
          <div className="font-display text-[15px] font-extrabold">Each size, start to end</div>
          <div className="mt-px text-[12px] text-muted">
            A close counts under the size it was opened at · after fees · times in UTC
          </div>
        </div>
      </div>

      {/* Desktop: one table. */}
      <div className="overflow-x-auto max-[760px]:hidden">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className={TH}>Size</th>
              <th className={TH}>Live</th>
              <th className={`${TH} text-right`}>Closes</th>
              <th className={`${TH} text-right`}>Win rate</th>
              <th className={`${TH} text-right`}>P&amp;L</th>
              <th className={`${TH} text-right`}>Return</th>
              <th className={`${TH} text-right`}>Per close</th>
              {whatIf !== null && <th className={`${TH} text-right`}>At size {fmtSize(whatIf)}</th>}
            </tr>
          </thead>
          <tbody>
            {newestFirst.map((r, i) => (
              <tr key={r.period.from} className={`border-b border-hair last:border-b-0 ${i === 0 ? 'bg-accent-soft/40' : ''}`}>
                <td className={TD}>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-text">{sizeText(r.period)}</span>
                    <Badge index={i} />
                  </div>
                </td>
                <td className={`${TD} text-muted`}>
                  <div>{liveText(r.period)}</div>
                  <div className="mt-0.5 text-[11px] text-faint" title={r.change ? changeTitle(r.change) : undefined}>
                    {periodDays(r.period)} days{changedBy(r.change)}
                  </div>
                </td>
                <td className={`${TD} text-right`}>{r.stats.trades}</td>
                <td className={`${TD} text-right`}>{r.stats.winRate === null ? '—' : `${fmtNum(r.stats.winRate, 1)}%`}</td>
                <td className={`${TD} text-right ${tone(r.stats.pnl)}`}>{fmtSignedMoney(r.stats.pnl)}</td>
                <td className={`${TD} text-right font-bold ${tone(r.stats.pct)}`}>{pctText(r.stats.pct)}</td>
                <td className={`${TD} text-right ${tone(r.stats.perTrade)}`}>{pctText(r.stats.perTrade, 3)}</td>
                {whatIf !== null && (
                  <td className={`${TD} text-right font-semibold`} style={{ color: WHAT_IF_COLOR }}>
                    {pctText(r.stats.whatIfPct)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phone: one card per size. */}
      <div className="flex flex-col gap-2.5 min-[761px]:hidden">
        {newestFirst.map((r, i) => (
          <div key={r.period.from} className={`rounded-row border border-border p-3 ${i === 0 ? 'bg-accent-soft/40' : 'bg-surface2'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[13px] font-bold">{sizeText(r.period)}</span>
                <Badge index={i} />
              </div>
              <span className={`font-mono text-[15px] font-extrabold ${tone(r.stats.pct)}`}>{pctText(r.stats.pct)}</span>
            </div>
            <div className="mt-1 font-mono text-[11px] text-muted">{liveText(r.period)}</div>
            <div className="mt-0.5 font-mono text-[11px] text-faint">
              {periodDays(r.period)} days{changedBy(r.change)}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[12px]">
              <span className="text-muted">Closes</span>
              <span className="text-right">{r.stats.trades}</span>
              <span className="text-muted">Win rate</span>
              <span className="text-right">{r.stats.winRate === null ? '—' : `${fmtNum(r.stats.winRate, 1)}%`}</span>
              <span className="text-muted">P&amp;L</span>
              <span className={`text-right ${tone(r.stats.pnl)}`}>{fmtSignedMoney(r.stats.pnl)}</span>
              <span className="text-muted">Per close</span>
              <span className={`text-right ${tone(r.stats.perTrade)}`}>{pctText(r.stats.perTrade, 3)}</span>
              {whatIf !== null && (
                <>
                  <span className="text-muted">At size {fmtSize(whatIf)}</span>
                  <span className="text-right font-semibold" style={{ color: WHAT_IF_COLOR }}>
                    {pctText(r.stats.whatIfPct)}
                  </span>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function Badge({ index }: { index: number }) {
  if (index > 1) return null
  return (
    <span
      className={`rounded-pill px-2 py-px font-mono text-[10px] font-bold uppercase tracking-[0.06em] ${
        index === 0 ? 'bg-accent text-on-accent' : 'border border-border bg-surface2 text-muted'
      }`}
    >
      {index === 0 ? 'Now' : 'Before'}
    </span>
  )
}

function changedBy(c: SizingChange | null): string {
  if (!c) return ''
  if (c.source === 'signal_log') return ' · from the Signal Log'
  return c.by ? ` · by ${c.by}` : ''
}
