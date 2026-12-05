import { BarChart3 } from 'lucide-react'
import MetricTile from './MetricTile'
import { fmtSignedMoney, fmtSignedPct } from '../../lib/format'
import type { RiskStats, TradeQuality } from '../../types/analytics'

interface PortfolioMetricsCardProps {
  quality: TradeQuality
  risk: RiskStats
  /** Closed-trade P&L in view, before fees. */
  totalReturnAbs: number
  totalReturnAbsNet: number
  /** Total Return %: each day on its starting balance, added up (before fees)… */
  totalReturnPct: number | null
  /** …and after fees. */
  totalReturnPctNet?: number | null
  feesSince: string | null
  /** The basis `quality` / `risk` were picked on; leads the P&L tile too. */
  afterFees?: boolean
}

/** "Portfolio Performance Metrics" — overall trading statistics tiles on the
 *  basis the "Profit shown" switch picks (the caller passes `quality` / `risk`
 *  on it); the P&L tile shows the other basis on hover. */
export default function PortfolioMetricsCard({
  quality,
  risk,
  totalReturnAbs,
  totalReturnAbsNet,
  totalReturnPct,
  totalReturnPctNet = null,
  feesSince,
  afterFees = false,
}: PortfolioMetricsCardProps) {
  // Every closed trade: wins + losses alone dropped the ones that closed at
  // exactly $0 (284 here against 289 everywhere else for the master).
  const totalTrades = quality.trades ?? quality.wins + quality.losses
  const even = quality.even ?? 0
  const pnlShown = afterFees ? totalReturnAbsNet : totalReturnAbs
  const pctShown = afterFees ? totalReturnPctNet : totalReturnPct

  return (
    <section
      className="rounded-card p-card border border-border bg-surface"
      data-aos="fade-up"
    >
      <div className="flex items-center gap-2.5 mb-3.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border border-accent-line bg-accent-soft text-accent">
          <BarChart3 size={16} />
        </span>
        <div>
          <div className="font-display text-[15px] font-extrabold">
            Portfolio Performance Metrics
          </div>
          <div className="text-[12px] text-muted mt-px">
            Overall trading statistics across all assets
          </div>
        </div>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-[10px]">
        <MetricTile label="Total Trades" value={`${totalTrades} Trades`} />
        <MetricTile
          label="Winrate"
          value={totalTrades > 0 ? `${quality.win_rate.toFixed(1)}%` : '—'}
          tone={totalTrades > 0 ? 'pos' : ''}
          sub={`${quality.wins}W / ${quality.losses}L${even > 0 ? ` / ${even} at $0` : ''}`}
        />
        <MetricTile
          label="Profit Factor"
          value={
            quality.profit_factor === null
              ? '—'
              : quality.profit_factor.toFixed(2)
          }
          tone={
            quality.profit_factor === null
              ? ''
              : quality.profit_factor >= 1
                ? 'pos'
                : 'neg'
          }
        />
        <MetricTile
          label={`Total P&L · ${afterFees ? 'after fees' : 'before fees'}`}
          value={fmtSignedMoney(pnlShown)}
          tone={pnlShown < 0 ? 'neg' : 'pos'}
          sub={pctShown === null ? undefined : fmtSignedPct(pctShown)}
          subTone={pctShown !== null && pctShown < 0 ? 'neg' : 'pos'}
          breakdown={{ gross: totalReturnAbs, net: totalReturnAbsNet, feesSince }}
        />
        <MetricTile
          label="Max Consecutive Winning Days"
          value={`${risk.best_streak} days`}
          tone="pos"
        />
        <MetricTile
          label="Max Consecutive Losing Days"
          value={`${risk.worst_streak} days`}
          tone="neg"
        />
      </div>
    </section>
  )
}
