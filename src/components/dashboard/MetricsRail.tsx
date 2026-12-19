import { fmtSignedMoney } from '../../lib/format'
import type { DashboardMetrics, FeeSummary } from '../../types/dashboard'
import PnlBreakdown from '../ui/PnlBreakdown'
import { useFeeBasis } from '../../context/FeeBasisContext'
import { onBasis } from '../../lib/feeBasis'

interface MetricsRailProps {
  metrics: DashboardMetrics
  fees?: FeeSummary
}

/** The 6-cell metrics rail: P&L · Win Rate · Profit Factor · Expectancy ·
 *  Max Drawdown · Sharpe, with hairline dividers. Every figure is on the
 *  basis the "Profit shown" switch picks (after fees by default) — a trade
 *  that won on price and lost through its fee counts as a loss after fees;
 *  the P&L cell shows the other basis on hover. */
export default function MetricsRail({ metrics, fees }: MetricsRailProps) {
  const feesSince = fees && fees.trades_without_fee > 0 ? fees.since : null
  const { basis, label } = useFeeBasis()
  const pnl = basis === 'net' ? metrics.net_pnl : metrics.gross_pnl
  const winRate = onBasis(basis, metrics.win_rate, metrics.win_rate_net)
  const profitFactor = onBasis(basis, metrics.profit_factor, metrics.profit_factor_net)
  const expectancy = onBasis(basis, metrics.expectancy, metrics.expectancy_net)
  const maxDrawdown = onBasis(basis, metrics.max_drawdown, metrics.max_drawdown_net)
  const sharpe = onBasis(basis, metrics.sharpe, metrics.sharpe_net)
  const cells = [
    {
      label: `P&L ${label}`,
      // Whole dollars, but cents under $10: "+$0" for +$0.40 read as nothing.
      value: fmtSignedMoney(pnl, Math.abs(pnl) < 10 ? 2 : 0),
      tone: pnl > 0 ? 'pos' : pnl < 0 ? 'neg' : '',
      breakdown: { gross: metrics.gross_pnl, net: metrics.net_pnl },
    },
    {
      label: 'Win Rate',
      value: winRate !== null ? `${winRate.toFixed(1)}%` : '—',
      tone: '',
    },
    {
      label: 'Profit Factor',
      value: profitFactor !== null ? profitFactor.toFixed(2) : '—',
      tone: profitFactor !== null && profitFactor >= 1 ? 'pos' : '',
    },
    {
      label: 'Expectancy',
      value: expectancy !== null ? fmtSignedMoney(expectancy) : '—',
      // Nothing to measure is not a loss: "—" was printed in red.
      tone: expectancy === null || expectancy === 0 ? '' : expectancy > 0 ? 'pos' : 'neg',
    },
    {
      label: 'Max Drawdown',
      // No drawdown is "0.00%", neutral, not a red "−0.00%".
      value: Math.abs(maxDrawdown) < 0.005 ? '0.00%' : `−${Math.abs(maxDrawdown).toFixed(2)}%`,
      tone: Math.abs(maxDrawdown) < 0.005 ? '' : 'neg',
    },
    {
      label: 'Sharpe',
      value: sharpe !== null ? sharpe.toFixed(2) : '—',
      tone: '',
    },
  ]

  return (
    <div
      className="grid grid-cols-[repeat(auto-fit,minmax(132px,1fr))] gap-px bg-hair border border-border rounded-rail overflow-hidden mb-stack"
      data-aos="fade-up"
      data-aos-delay="100"
    >
      {cells.map((c) => (
        <div
          className="bg-surface py-3.5 px-4 flex flex-col gap-1.5"
          key={c.label}
        >
          <span className="text-[10.5px] font-bold tracking-[0.4px] text-faint uppercase">
            {c.label}
          </span>
          {'breakdown' in c && c.breakdown ? (
            <PnlBreakdown gross={c.breakdown.gross} net={c.breakdown.net} feesSince={feesSince}>
              <span
                className={`font-mono text-[17px] font-extrabold${c.tone === 'pos' ? ' text-green' : c.tone === 'neg' ? ' text-red' : ''}`}
              >
                {c.value}
              </span>
            </PnlBreakdown>
          ) : (
            <span
              className={`font-mono text-[17px] font-extrabold${c.tone === 'pos' ? ' text-green' : c.tone === 'neg' ? ' text-red' : ''}`}
            >
              {c.value}
            </span>
          )}
        </div>
      ))}
    </div>
  )
}
