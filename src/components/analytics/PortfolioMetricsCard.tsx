import { BarChart3 } from 'lucide-react'
import CardHeader from './CardHeader'
import MetricTile from './MetricTile'
import { fmtSignedMoney, fmtSignedPct } from '../../lib/format'
import { settledTrades } from '../../lib/analyticsFigures'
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
  const pending = quality.pending ?? 0
  const settled = settledTrades(quality)
  const pnlShown = afterFees ? totalReturnAbsNet : totalReturnAbs
  const pctShown = afterFees ? totalReturnPctNet : totalReturnPct

  return (
    <section
      className="rounded-card p-card border border-border bg-surface"
      data-aos="fade-up"
    >
      <CardHeader icon={BarChart3} title="Portfolio Performance Metrics" subtitle="Overall trading statistics across all assets" />

      <div className="grid grid-cols-1 gap-x-6 min-[700px]:max-[1100px]:grid-cols-2">
        <MetricTile layout="row" label="Total Trades" value={`${totalTrades} Trades`} />
        <MetricTile
          layout="row"
          label="Winrate"
          value={settled > 0 ? `${quality.win_rate.toFixed(1)}%` : '—'}
          tone={settled > 0 ? 'pos' : ''}
          sub={`${quality.wins}W / ${quality.losses}L${even > 0 ? ` / ${even} at $0` : ''}${pending > 0 ? ` / ${pending} pending` : ''}`}
        />
        <MetricTile
          layout="row"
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
          layout="row"
          label={`Total P&L · ${afterFees ? 'after fees' : 'before fees'}`}
          value={fmtSignedMoney(pnlShown)}
          tone={pnlShown < 0 ? 'neg' : 'pos'}
          // Two decimals, like the Total Return above it ("+4.7%" beside "+4.68%").
          sub={pctShown === null ? undefined : fmtSignedPct(pctShown, 2)}
          subTone={pctShown !== null && pctShown < 0 ? 'neg' : 'pos'}
          breakdown={{ gross: totalReturnAbs, net: totalReturnAbsNet, feesSince }}
        />
        <MetricTile
          layout="row"
          label="Max Consecutive Winning Days"
          value={`${risk.best_streak} days`}
          tone="pos"
        />
        <MetricTile
          layout="row"
          label="Max Consecutive Losing Days"
          value={`${risk.worst_streak} days`}
          tone="neg"
        />
      </div>
    </section>
  )
}
