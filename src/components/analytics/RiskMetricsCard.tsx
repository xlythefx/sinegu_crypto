import { Activity, Gauge, RefreshCw, Shield, TrendingDown } from 'lucide-react'
import CardHeader from './CardHeader'
import MetricTile from './MetricTile'
import { fmtMoney, fmtSignedMoney } from '../../lib/format'
import { recoveryFactor } from '../../lib/analyticsFigures'
import type { RiskStats } from '../../types/analytics'

interface RiskMetricsCardProps {
  risk: RiskStats
  /** CLOSED-trade P&L in view, on the basis in view — the same trades the
   *  drawdown is measured on. */
  realizedPnl: number
}

/** "Risk-Adjusted Performance" — drawdown, Sharpe/Sortino, volatility tiles
 *  with a tap-able ⓘ explaining each metric. */
export default function RiskMetricsCard({
  risk,
  realizedPnl,
}: RiskMetricsCardProps) {
  const ddAbs = Math.abs(risk.max_drawdown_abs)
  // Closed profit over the closed-trade drawdown (see `recoveryFactor`).
  const recovery = recoveryFactor(realizedPnl, risk.max_drawdown_abs)

  return (
    <section
      className="rounded-card p-card border border-border bg-surface"
      data-aos="fade-up"
      data-aos-delay="100"
    >
      <CardHeader icon={Shield} title="Risk-Adjusted Performance" subtitle="How efficiently you generate returns relative to risk taken" />

      <div className="grid grid-cols-1 gap-x-6 min-[700px]:max-[1100px]:grid-cols-2">
        <MetricTile
          layout="row"
          label="Max Drawdown"
          value={ddAbs > 0 ? fmtSignedMoney(-ddAbs) : fmtMoney(0)}
          tone={ddAbs > 0 ? 'neg' : ''}
          sub={
            risk.max_drawdown_pct === null
              ? undefined
              : `${Math.abs(risk.max_drawdown_pct).toFixed(2)}% from peak`
          }
          icon={TrendingDown}
          iconTone="neg"
          tooltip="Largest peak-to-trough decline in cumulative P&L. Smaller is better."
        />
        <MetricTile
          layout="row"
          label="Recovery Factor"
          value={recovery === null ? '—' : recovery.toFixed(2)}
          tone={recovery === null ? '' : recovery >= 1 ? 'pos' : 'neg'}
          sub="Closed profit ÷ drawdown"
          icon={RefreshCw}
          tooltip="Profit from closed trades divided by the max drawdown of those trades. Above 1 means profits exceed the worst losing stretch; above 3 is strong."
        />
        <MetricTile
          layout="row"
          label="Sharpe Ratio"
          value={risk.sharpe === null ? '—' : risk.sharpe.toFixed(2)}
          tone={
            risk.sharpe === null
              ? ''
              : risk.sharpe >= 1
                ? 'pos'
                : risk.sharpe < 0
                  ? 'neg'
                  : ''
          }
          icon={Gauge}
          tooltip="Average daily return per unit of its ups and downs, annualized — measured on the same daily % as Total Return. >1 is good, >2 excellent."
        />
        <MetricTile
          layout="row"
          label="Sortino Ratio"
          value={risk.sortino === null ? '—' : risk.sortino.toFixed(2)}
          tone={
            risk.sortino === null
              ? ''
              : risk.sortino >= 1
                ? 'pos'
                : risk.sortino < 0
                  ? 'neg'
                  : ''
          }
          icon={Gauge}
          tooltip="Like Sharpe but only penalizes downside volatility. Higher means losses are well-controlled."
        />
        <MetricTile
          layout="row"
          label="Volatility"
          value={risk.volatility === null ? '—' : `${risk.volatility.toFixed(2)}%`}
          sub="Annualized"
          icon={Activity}
          tooltip="How much the daily % (the days Total Return adds up) swings around its average, annualized."
        />
        <MetricTile
          layout="row"
          label="Risk Score"
          value={risk.risk_score === null ? '—' : risk.risk_score.toFixed(0)}
          tone={
            risk.risk_score === null
              ? ''
              : risk.risk_score >= 60
                ? 'pos'
                : risk.risk_score < 40
                  ? 'neg'
                  : ''
          }
          sub="Based on Sharpe & DD"
          icon={Shield}
          tooltip="Composite indicator: combines Sharpe ratio quality with drawdown magnitude."
        />
      </div>
    </section>
  )
}
