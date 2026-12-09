import { TrendingUp } from 'lucide-react'
import { fmtSignedMoney, fmtSignedPct } from '../../lib/format'
import InfoTip from './InfoTip'
import PnlBreakdown from '../ui/PnlBreakdown'

interface TotalReturnCardProps {
  /** The days' % added, before fees. */
  totalReturnPct: number | null
  /** Closed-trade P&L in view, before / after fees. */
  totalReturnAbs: number
  totalReturnAbsNet: number
  /** True when a symbol / strategy chip is active. */
  filtered: boolean
  /** Set when some trades in the totals carry no fee on record. */
  feesSince: string | null
  /** Lead with the after-fees figures (the "Profit shown" switch's default). */
  afterFees?: boolean
  /** The same % after fees — read only when `afterFees`. */
  totalReturnPctNet?: number | null
}

const CARD =
  'rounded-card p-card border border-accent-line bg-[linear-gradient(160deg,var(--accentSoft),var(--surface))] flex flex-col gap-2 h-full'
const LABEL =
  'inline-flex items-center gap-[5px] text-[10.5px] font-extrabold tracking-[0.5px] text-faint uppercase pt-[5px]'
// The page's one 30px hero figure (DESIGN.md, type scale).
const VALUE = 'font-mono text-[30px] font-extrabold tracking-[-0.6px] leading-tight'

/**
 * The lead KPI card: Total Return — each closed trade's P&L over the balance
 * the bot sized it on, added per day, the days in view added (the API's
 * ReturnCalculator; the Date Range tile's Period Return, the calendar and
 * every admin screen show the same number). A withdrawal makes later trades
 * smaller in dollars and never moves it.
 *
 * Until 2026-12-01 it flipped to a "Return on Deposit" back face (P&L over
 * the money ever paid in) — a second percentage for the same trades, removed
 * when the team chose one computation for every % on the platform.
 */
export default function TotalReturnCard({
  totalReturnPct,
  totalReturnAbs,
  totalReturnAbsNet,
  filtered,
  feesSince,
  afterFees = false,
  totalReturnPctNet = null,
}: TotalReturnCardProps) {
  const pct = afterFees ? totalReturnPctNet : totalReturnPct
  const abs = afterFees ? totalReturnAbsNet : totalReturnAbs
  const bar = Math.min(100, Math.max(0, pct ?? 0))

  return (
    <div className={CARD}>
      <div className="flex items-start justify-between gap-2.5 mb-1">
        <span className={LABEL}>{filtered ? 'Filtered Return' : 'Total Return'}</span>
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border border-accent-line bg-accent-soft text-accent">
          <TrendingUp size={16} aria-hidden="true" />
        </span>
      </div>

      <div className={`${VALUE} ${(pct ?? abs) < 0 ? 'text-red' : 'text-accent'}`}>
        {pct === null ? '—' : fmtSignedPct(pct, 2)}
      </div>
      <div className="text-[12.5px] font-semibold text-muted">
        <PnlBreakdown gross={totalReturnAbs} net={totalReturnAbsNet} feesSince={feesSince}>
          {fmtSignedMoney(abs)}
        </PnlBreakdown>{' '}
        {filtered ? 'on the selection' : 'closed trades'} · {afterFees ? 'after fees' : 'before fees'}
      </div>

      <div className="mt-2 h-1.5 bg-surface2 rounded-[3px] overflow-hidden">
        <div
          className="h-full rounded-[3px] bg-[linear-gradient(90deg,var(--accent),var(--accentStrong,var(--accent)))] transition-[width] duration-500"
          style={{ width: `${bar}%` }}
        />
      </div>

      <div className="mt-1 flex items-center gap-2">
        <span className="text-[11.5px] text-faint font-semibold">
          {filtered ? 'Selected trades, daily %' : "Each day's %, added up"}
        </span>
        <InfoTip
          label={filtered ? 'Filtered Return' : 'Total Return'}
          text="Each trade's profit over the balance it was sized on, added up per day, and the days added. Taking money out never changes it; in a month with a big deposit or withdrawal it can point the other way from the dollars."
        />
      </div>
    </div>
  )
}
