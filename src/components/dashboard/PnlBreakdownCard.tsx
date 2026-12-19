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

/** Sits beside the calendar: Daily / Weekly / Monthly realized P&L on the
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
  // The UTC month: "Monthly" is the UTC month to date, and named from the
  // browser's own clock the card said "January" over December's total for
  // the first hours of the month east of UTC.
  const monthLabel = new Date().toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  const rows = [
    { label: 'Daily', gross: breakdown.daily, net: net.daily, pct: returns?.daily },
    { label: 'Weekly', gross: breakdown.weekly, net: net.weekly, pct: returns?.weekly },
    { label: 'Monthly', gross: breakdown.monthly, net: net.monthly, pct: returns?.monthly },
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
            Realized · {label} · {monthLabel}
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
              {r.label} P&L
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
