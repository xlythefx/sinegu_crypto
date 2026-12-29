import PnlBreakdown from '../ui/PnlBreakdown'
import { fmtMoney, fmtSignedMoney, fmtSignedPct } from '../../lib/format'
import { settledTrades } from '../../lib/analyticsFigures'
import type { RiskStats, TradeQuality } from '../../types/analytics'
import type { FeeSummary } from '../../types/dashboard'

interface AnalyticsFiguresStripProps {
  /** Closed-trade P&L before / after exchange fees. */
  gross: number
  net: number
  /** The days' % added, on each basis (null = nothing measurable). */
  returnPct: number | null
  returnPctNet: number | null
  quality: TradeQuality
  risk: RiskStats
  fees: FeeSummary
  trades: number
  afterFees: boolean
}

const CELL = 'flex min-w-0 flex-col gap-1.5'
const LABEL = 'font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-muted'
const VALUE = 'font-mono text-[22px] font-semibold leading-none max-[620px]:text-[18px]'

const tone = (n: number | null) =>
  n === null || n === 0 ? 'text-text' : n > 0 ? 'text-green' : 'text-red'

/**
 * The six figures every sub-page of an admin's Performance Analytics opens
 * with (2026-12-15, option A): profit, return, trades, win rate, max
 * drawdown and exchange fees, on the page's fee basis. It replaces the four
 * cards that each repeated the profit; nothing here is computed, every value
 * is the payload's (or the period return the page already added up).
 */
export default function AnalyticsFiguresStrip({
  gross,
  net,
  returnPct,
  returnPctNet,
  quality,
  risk,
  fees,
  trades,
  afterFees,
}: AnalyticsFiguresStripProps) {
  const profit = afterFees ? net : gross
  const pct = afterFees ? returnPctNet : returnPct
  const dd = risk.max_drawdown_pct
  const feesSince = fees.trades_without_fee > 0 ? fees.since : null

  return (
    <section
      aria-label="Key figures"
      className="grid grid-cols-6 gap-x-5 gap-y-4 rounded-card border border-border bg-surface px-5 py-4 max-[1100px]:grid-cols-3 max-[620px]:grid-cols-2"
    >
      <div className={CELL}>
        <span className={LABEL}>{afterFees ? 'Profit after fees' : 'Profit before fees'}</span>
        <span className={`${VALUE} ${tone(profit)}`}>
          <PnlBreakdown gross={gross} net={net} feesSince={feesSince}>
            {fmtSignedMoney(profit)}
          </PnlBreakdown>
        </span>
      </div>
      <div className={CELL}>
        <span className={LABEL}>Return</span>
        <span className={`${VALUE} ${tone(pct)}`}>{pct === null ? '—' : fmtSignedPct(pct, 2)}</span>
      </div>
      <div className={CELL}>
        <span className={LABEL}>Trades</span>
        <span className={VALUE}>{trades.toLocaleString('en-US')}</span>
      </div>
      <div className={CELL}>
        <span className={LABEL}>Win rate</span>
        <span className={VALUE}>{settledTrades(quality) > 0 ? `${quality.win_rate.toFixed(1)}%` : '—'}</span>
      </div>
      <div className={CELL}>
        <span className={LABEL}>Max drawdown</span>
        <span className={`${VALUE} ${dd ? 'text-red' : 'text-text'}`}>
          {dd === null ? '—' : dd === 0 ? '0.00%' : `−${Math.abs(dd).toFixed(2)}%`}
        </span>
      </div>
      <div className={CELL}>
        <span className={LABEL}>Exchange fees</span>
        <span className={VALUE}>{fees.total === 0 ? '$0.00' : `−${fmtMoney(fees.total)}`}</span>
      </div>
    </section>
  )
}
