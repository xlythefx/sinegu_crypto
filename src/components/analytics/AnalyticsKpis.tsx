import { ArrowDown, ArrowUp, LineChart, Receipt } from 'lucide-react'
import { fmtMediumDate, fmtMoney, fmtSignedMoney } from '../../lib/format'
import TotalReturnCard from './TotalReturnCard'
import PnlBreakdown from '../ui/PnlBreakdown'
import type { DayExtreme } from '../../types/analytics'
import type { FeeSummary } from '../../types/dashboard'

interface AnalyticsKpisProps {
  totalReturnPct: number | null
  /** Before fees. */
  totalReturnAbs: number
  totalReturnAbsNet: number
  /** True when a symbol / strategy chip is active. */
  filtered: boolean
  avgDailyPnl: number | null
  avgDailyPnlNet: number | null
  tradingDays: number
  bestDay: DayExtreme | null
  worstDay: DayExtreme | null
  fees: FeeSummary
  /**
   * The "Profit shown" switch is on After fees (the default since
   * 2026-11-30): every money figure leads AFTER exchange fees, with before
   * fees in the hover. Best / Worst Day are then the best and worst days
   * after fees, which the caller passes as `bestDay` / `worstDay`.
   */
  afterFees?: boolean
  /** The Total Return % after fees (afterFees only). */
  totalReturnPctNet?: number | null
  /** Leave out the Total Return hero (the admin's sub-pages, whose figures
   *  strip already shows the return and the profit). */
  hideTotal?: boolean
}

// The four small figures beside the Total Return hero (2026-12-09: a 2 × 2
// grid in the page's narrow right column, values on DESIGN.md's 18px step).
const CARD =
  'rounded-card px-4 py-3.5 border border-border bg-surface flex flex-col gap-1.5 min-w-0'
const LABEL =
  'inline-flex items-center gap-[5px] text-[10.5px] font-extrabold tracking-[0.5px] text-faint uppercase'
const VALUE = 'font-mono text-[18px] font-extrabold tracking-[-0.3px]'
const SUB = 'text-[11.5px] font-semibold text-muted'

/** The analytics KPI cards: Total Return (the days' % added) as the hero,
 *  then Avg Daily P&L, Exchange Fees, Best Day and Worst Day — on the basis
 *  the "Profit shown" switch picks (`afterFees`, the default), each money
 *  figure showing the other basis on hover. Exchange Fees is the cost of
 *  running the strategy as a number of its own. */
export default function AnalyticsKpis({
  totalReturnPct,
  totalReturnAbs,
  totalReturnAbsNet,
  filtered,
  avgDailyPnl,
  avgDailyPnlNet,
  tradingDays,
  bestDay,
  worstDay,
  fees,
  afterFees = false,
  totalReturnPctNet = null,
  hideTotal = false,
}: AnalyticsKpisProps) {
  const feesSince = fees.trades_without_fee > 0 ? fees.since : null
  const basis = afterFees ? 'after fees' : 'before fees'
  const avgShown = afterFees ? avgDailyPnlNet : avgDailyPnl
  const bestShown = bestDay ? (afterFees ? bestDay.pnl_net : bestDay.pnl) : null
  const worstShown = worstDay ? (afterFees ? worstDay.pnl_net : worstDay.pnl) : null

  return (
    <div className="flex flex-col gap-stack" data-aos="fade-up" data-aos-delay="200">
      {!hideTotal && (
        <TotalReturnCard
          totalReturnPct={totalReturnPct}
          totalReturnAbs={totalReturnAbs}
          totalReturnAbsNet={totalReturnAbsNet}
          filtered={filtered}
          feesSince={feesSince}
          afterFees={afterFees}
          totalReturnPctNet={totalReturnPctNet}
        />
      )}

      <div className="grid grid-cols-2 gap-3 min-[700px]:max-[1100px]:grid-cols-4">
        <div className={CARD}>
          <span className={LABEL}>
            <LineChart size={13} className="text-accent" aria-hidden="true" /> Avg Daily P&L
          </span>
          <div className={`${VALUE} ${(avgShown ?? 0) < 0 ? 'text-red' : 'text-accent'}`}>
            {avgDailyPnl === null || avgDailyPnlNet === null || avgShown === null ? (
              '—'
            ) : (
              <PnlBreakdown
                gross={avgDailyPnl}
                net={avgDailyPnlNet}
                feesSince={feesSince}
                heading="Per trading day"
              >
                {fmtSignedMoney(avgShown)}
              </PnlBreakdown>
            )}
          </div>
          <div className={SUB}>
            {tradingDays} trading days · {basis}
          </div>
        </div>

        {/* What the exchange took: commission on every fill plus funding while
            positions were held. Its own card because a cost that only ever
            appears as the gap between two other numbers is never seen. */}
        <div className={CARD}>
          <span className={LABEL}>
            <Receipt size={13} className="text-muted" aria-hidden="true" /> Exchange Fees
          </span>
          <div className={`${VALUE} whitespace-nowrap text-text`}>
            {fees.total === 0 ? '$0.00' : `−${fmtMoney(fees.total)}`}
          </div>
          <div className={SUB}>
            Commission + funding · {fees.trades_with_fee.toLocaleString('en-US')} trade
            {fees.trades_with_fee === 1 ? '' : 's'}
          </div>
          {fees.trades_without_fee > 0 && (
            <div className="text-[10.5px] text-faint font-semibold leading-[1.45]">
              Recorded from {fmtMediumDate(fees.since)} —{' '}
              {fees.trades_without_fee.toLocaleString('en-US')} earlier trade
              {fees.trades_without_fee === 1 ? '' : 's'} show the same figure before and after.
            </div>
          )}
        </div>

        <div className={CARD}>
          <span className={LABEL}>
            <ArrowUp size={13} className="text-green" aria-hidden="true" /> Best Day
          </span>
          <div
            className={`${VALUE} ${bestShown !== null && bestShown < 0 ? 'text-red' : 'text-green'}`}
          >
            {bestDay && bestShown !== null ? (
              <PnlBreakdown
                gross={bestDay.pnl}
                net={bestDay.pnl_net}
                heading={fmtMediumDate(bestDay.date)}
              >
                {fmtSignedMoney(bestShown)}
              </PnlBreakdown>
            ) : (
              '—'
            )}
          </div>
          <div className={SUB}>
            {bestDay ? `${fmtMediumDate(bestDay.date)} · ${basis}` : 'Largest single day gain'}
          </div>
        </div>

        <div className={CARD}>
          <span className={LABEL}>
            <ArrowDown size={13} className="text-red" aria-hidden="true" /> Worst Day
          </span>
          <div
            className={`${VALUE} ${worstShown !== null && worstShown >= 0 ? 'text-green' : 'text-red'}`}
          >
            {worstDay && worstShown !== null ? (
              <PnlBreakdown
                gross={worstDay.pnl}
                net={worstDay.pnl_net}
                heading={fmtMediumDate(worstDay.date)}
              >
                {fmtSignedMoney(worstShown)}
              </PnlBreakdown>
            ) : (
              '—'
            )}
          </div>
          <div className={SUB}>
            {worstDay ? `${fmtMediumDate(worstDay.date)} · ${basis}` : 'Largest single day loss'}
          </div>
        </div>
      </div>
    </div>
  )
}
