import { Activity } from 'lucide-react'
import { fmtSignedMoney, fmtSignedPct } from '../../lib/format'
import { returnOnBasis } from '../../lib/periodReturn'
import type { PeriodReturns, PnlBreakdown as PnlPeriods } from '../../types/dashboard'
import PnlBreakdown from '../ui/PnlBreakdown'
import { useFeeBasis } from '../../context/FeeBasisContext'

interface PnlBreakdownCardProps {
  /** Before fees. */
  breakdown: PnlPeriods
  /** After fees, same keys. */
  net: PnlPeriods
  /** Each window's % — the calendar's days added. Optional on an older API. */
  returns?: PeriodReturns
}

/** Sits beside the calendar: realized P&L today, over the last 7 days and this month so far, on the
 *  basis the "Profit shown" switch picks (after fees by default), each as
 *  amount + percentage; hover a figure for the other basis. These are recent
 *  windows, all inside the fee ledger's era, so no "fees recorded from…"
 *  caveat is needed here. */
export default function PnlBreakdownCard({
  breakdown,
  net,
  returns,
}: PnlBreakdownCardProps) {
  const { afterFees, label } = useFeeBasis()
  // Each row names its own window (2026-12-30): the card used to say
  // "December 2026" over all three, but the week can start in November. The
  // calendar beside it is where another month is read.
  const rows = [
    { label: 'Today', gross: breakdown.daily, net: net.daily, pct: returns?.daily },
    { label: 'Last 7 days', gross: breakdown.weekly, net: net.weekly, pct: returns?.weekly },
    { label: 'This month', gross: breakdown.monthly, net: net.monthly, pct: returns?.monthly },
  ].map((r) => ({ ...r, value: afterFees ? r.net : r.gross, pctShown: returnOnBasis(r.pct, afterFees) }))
  return (
    <section
      className="rounded-card p-card border border-border bg-surface flex-1"
      data-aos="fade-up"
      data-aos-delay="350"
    >
      <div className="flex items-center gap-2.5 mb-3.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border border-accent-line bg-accent-soft text-accent">
          <Activity size={16} />
        </span>
        <div>
          <div className="font-display text-[15px] font-extrabold">
            P&L Breakdown
          </div>
          <div className="text-[12px] text-muted mt-px">
            Realized · {label} · UTC days
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-2.5">
        {rows.map((r) => (
          <div
            className="flex items-center justify-between py-[13px] px-3.5 rounded-row bg-surface2 border border-hair"
            key={r.label}
          >
            <span className="text-[12.5px] font-bold text-muted">
              {r.label}
            </span>
            <div className="flex flex-col items-end gap-0.5">
              <PnlBreakdown gross={r.gross} net={r.net} heading={`${r.label} · realized`}>
                <span
                  className={`font-mono text-[15px] font-extrabold ${r.value < 0 ? 'text-red' : 'text-green'}`}
                >
                  {fmtSignedMoney(r.value)}
                </span>
              </PnlBreakdown>
              {r.pctShown !== null && (
                <span
                  className={`font-mono text-[11px] font-bold ${r.pctShown < 0 ? 'text-red' : 'text-green'}`}
                  title="Each day's % added — the same figure as the P&L calendar"
                >
                  {fmtSignedPct(r.pctShown, 2)}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
