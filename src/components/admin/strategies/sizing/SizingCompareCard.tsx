import { ArrowRightLeft } from 'lucide-react'
import { fmtDateTimeUtc, fmtNum, fmtSignedMoney, fmtSignedPct } from '../../../../lib/format'
import { fmtSize, periodDays } from '../../../../lib/strategySizing'
import type { PeriodRow } from './SizingPeriodsCard'

const tone = (v: number | null) => (v === null ? 'text-muted' : v < 0 ? 'text-red' : v > 0 ? 'text-green' : 'text-text')

/**
 * The question Dima asked, answered first: the size now against the size
 * before it — what each made in %, over how many days and closes.
 */
export default function SizingCompareCard({ rows }: { rows: PeriodRow[] }) {
  const current = rows[rows.length - 1]
  const previous = rows.length > 1 ? rows[rows.length - 2] : null
  if (!current) return null

  return (
    <section className="rounded-card border border-border bg-surface p-card" data-aos="fade-up">
      <div className="mb-3.5 flex items-center gap-2.5">
        <span className="grid h-7 w-7 flex-none place-items-center rounded-[9px] border border-accent-line bg-accent-soft text-accent">
          <ArrowRightLeft size={15} />
        </span>
        <div>
          <div className="font-display text-[15px] font-extrabold">Size before vs size now</div>
          <div className="mt-px text-[12px] text-muted">The days' % added, after fees</div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
        {previous ? <Tile label="Before" row={previous} /> : <Empty />}
        <Tile label="Now" row={current} highlight />
      </div>
    </section>
  )
}

function Tile({ label, row, highlight = false }: { label: string; row: PeriodRow; highlight?: boolean }) {
  const { period: p, stats: s } = row
  return (
    <div className={`rounded-row border p-3.5 ${highlight ? 'border-accent-line bg-accent-soft/40' : 'border-border bg-surface2'}`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-faint">{label}</span>
        <span className="font-mono text-[12px] font-bold text-text">
          Size {fmtSize(p.base_size)}
          {p.max_size !== null && <span className="font-semibold text-muted"> · max {fmtSize(p.max_size)}</span>}
        </span>
      </div>
      <div className={`mt-2 font-mono text-[24px] font-extrabold leading-none ${tone(s.pct)}`}>
        {s.pct === null ? '—' : fmtSignedPct(s.pct, 2)}
      </div>
      <div className={`mt-1 font-mono text-[12px] ${tone(s.pnl)}`}>{fmtSignedMoney(s.pnl)}</div>
      <div className="mt-2.5 font-mono text-[11px] leading-relaxed text-muted">
        {s.trades} {s.trades === 1 ? 'close' : 'closes'}
        {s.winRate !== null && ` · ${fmtNum(s.winRate, 1)}% won`}
        <br />
        {s.perTrade !== null && (
          <>
            {fmtSignedPct(s.perTrade, 3)} per close
            <br />
          </>
        )}
        {periodDays(p)} days · from {fmtDateTimeUtc(p.from)} UTC
      </div>
    </div>
  )
}

function Empty() {
  return (
    <div className="grid place-items-center rounded-row border border-dashed border-border bg-surface2 p-3.5 text-center text-[12.5px] text-muted">
      No size change on record for this coin yet.
    </div>
  )
}
