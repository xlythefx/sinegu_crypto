import { CalendarRange } from 'lucide-react'
import { fmtNum, fmtSignedMoney, fmtSignedPct } from '../../../../lib/format'
import { fmtSize, strategyOf, summarize } from '../../../../lib/strategySizing'
import type { SizingTrade } from '../../../../types/strategySizing'
import { WHAT_IF_COLOR } from './sizingShared'

const tone = (v: number | null) => (v === null ? 'text-muted' : v < 0 ? 'text-red' : v > 0 ? 'text-green' : 'text-text')
const pctText = (v: number | null) => (v === null ? '—' : fmtSignedPct(v, 2))

/**
 * What the coin made in the dates picked (all time by default), and per
 * strategy when more than one traded it.
 */
export default function SizingRangeCard({
  trades,
  label,
  whatIf,
}: {
  trades: SizingTrade[]
  label: string
  whatIf: number | null
}) {
  const total = summarize(trades, whatIf)
  const byStrategy = new Map<string, SizingTrade[]>()
  for (const t of trades) {
    const k = strategyOf(t)
    byStrategy.set(k, [...(byStrategy.get(k) ?? []), t])
  }
  const strategies = [...byStrategy.entries()]
    .map(([name, list]) => ({ name, s: summarize(list, whatIf) }))
    .sort((a, b) => (b.s.pct ?? -Infinity) - (a.s.pct ?? -Infinity))

  return (
    <section className="rounded-card border border-border bg-surface p-card" data-aos="fade-up">
      <div className="mb-3.5 flex items-center gap-2.5">
        <span className="grid h-7 w-7 flex-none place-items-center rounded-[9px] border border-accent-line bg-accent-soft text-accent">
          <CalendarRange size={15} />
        </span>
        <div className="min-w-0">
          <div className="font-display text-[15px] font-extrabold">Made in these dates</div>
          <div className="mt-px truncate text-[12px] text-muted">{label} · after fees</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Figure label="Return" value={pctText(total.pct)} className={tone(total.pct)} big />
        <Figure label="P&L" value={fmtSignedMoney(total.pnl)} className={tone(total.pnl)} big />
        <Figure label="Closes" value={String(total.trades)} />
        <Figure label="Win rate" value={total.winRate === null ? '—' : `${fmtNum(total.winRate, 1)}%`} />
      </div>
      {whatIf !== null && total.trades > 0 && (
        <p className="mt-3 rounded-row border border-border bg-surface2 px-3 py-2 font-mono text-[12px] text-muted">
          At size {fmtSize(whatIf)} on every entry:{' '}
          <b style={{ color: WHAT_IF_COLOR }}>{pctText(total.whatIfPct)}</b> ·{' '}
          <b style={{ color: WHAT_IF_COLOR }}>{fmtSignedMoney(total.whatIfPnl)}</b>
        </p>
      )}
      {total.unmeasured > 0 && (
        <p className="mt-2 text-[11.5px] text-faint">
          {total.unmeasured} {total.unmeasured === 1 ? 'close has' : 'closes have'} no balance on record and {total.unmeasured === 1 ? 'is' : 'are'} left out of the %.
        </p>
      )}

      {strategies.length > 1 && (
        <div className="mt-3.5 border-t border-hair pt-3">
          <p className="mb-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-faint">By strategy</p>
          <ul className="flex flex-col gap-1.5">
            {strategies.map(({ name, s }) => (
              <li key={name} className="flex items-baseline justify-between gap-3 text-[12.5px]">
                <span className="min-w-0 truncate text-text" title={name}>
                  {name}
                </span>
                <span className="flex-none font-mono">
                  <span className="text-muted">{s.trades} · </span>
                  <span className={tone(s.pnl)}>{fmtSignedMoney(s.pnl)}</span>
                  <span className={`ml-2 font-bold ${tone(s.pct)}`}>{pctText(s.pct)}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

function Figure({ label, value, className = 'text-text', big = false }: { label: string; value: string; className?: string; big?: boolean }) {
  return (
    <div className="rounded-row border border-border bg-surface2 px-3 py-2.5">
      <div className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-faint">{label}</div>
      <div className={`mt-1 font-mono font-extrabold ${big ? 'text-[20px]' : 'text-[15px]'} ${className}`}>{value}</div>
    </div>
  )
}
