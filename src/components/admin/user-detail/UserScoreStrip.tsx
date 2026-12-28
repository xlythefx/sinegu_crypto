import { Activity, CircleDollarSign, Layers, Percent, Target, Wallet } from 'lucide-react'
import MetricTile, { type Tone } from '../../analytics/MetricTile'
import { EXCHANGE_META } from '../../exchanges/meta'
import { fmtMoney, fmtSignedMoney, fmtSignedPct } from '../../../lib/format'
import { periodWords, type ScorePeriod } from '../../../lib/userScoreboard'
import type { AdminUserScoreboard, AdminUserSummary } from '../../../types/admin'

const toneOf = (n: number | null | undefined): Tone => (n == null || n === 0 ? '' : n < 0 ? 'neg' : 'pos')

interface UserScoreStripProps {
  summary: AdminUserSummary | null
  board: AdminUserScoreboard | null
  period: ScorePeriod
  /** The first read is still on its way. */
  loading: boolean
  /** A newer period / exchange is on its way; the figures shown are the last ones. */
  updating: boolean
}

/**
 * The six numbers that open a user's page (2026-12-28). Balance and Open now
 * are the account as it stands; Profit, Return, Trades and Win rate are the
 * closed trades of the period picked beside the tabs, after exchange fees
 * (before fees on the profit's hover). They replaced the Balance card and
 * the Performance Metrics card: profit factor and day streaks live in
 * Analytics → Risk.
 */
export default function UserScoreStrip({ summary, board, period, loading, updating }: UserScoreStripProps) {
  const scope = summary && summary.exchange !== 'all' ? EXCHANGE_META[summary.exchange].label : null

  if (!summary || !board) {
    return (
      <section className="mb-stack grid min-h-[104px] place-items-center rounded-card border border-border bg-surface p-card text-[13.5px] text-muted">
        {loading ? 'Loading the figures…' : 'Could not load this user’s figures.'}
      </section>
    )
  }

  // Zero accounts under an exchange filter means "nothing connected there",
  // which must not read as a $0.00 balance: that looks like a wiped account.
  if (scope && summary.accounts === 0) {
    return (
      <section className="mb-stack grid min-h-[104px] place-items-center rounded-card border border-dashed border-border bg-surface2 p-card text-center text-[13.5px] text-muted">
        No {scope} account connected. There is nothing to show for this exchange.
      </section>
    )
  }

  const t = board.totals
  const words = periodWords(period)
  const open = board.open

  return (
    <section
      className={`mb-stack rounded-card border border-border bg-surface p-card transition-opacity duration-200 ${updating ? 'opacity-60' : ''}`}
      aria-busy={updating || undefined}
      aria-label={`The account in numbers, ${words}`}
    >
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
        <MetricTile
          label="Balance now"
          icon={Wallet}
          value={fmtMoney(summary.balance)}
          sub={`${fmtMoney(summary.equity)} with open trades`}
          tooltip="The wallet balance the exchange reports now. The line under it adds the profit or loss of the trades still open."
        />
        <MetricTile
          label="Profit"
          icon={CircleDollarSign}
          value={fmtSignedMoney(t.realized_pnl_net)}
          tone={toneOf(t.realized_pnl_net)}
          sub={`After fees · ${words}`}
          breakdown={{ gross: t.realized_pnl, net: t.realized_pnl_net }}
          tooltip="Closed trades only, after exchange fees. Hover or tap the figure for the amount before fees."
        />
        <MetricTile
          label="Return"
          icon={Percent}
          value={t.return_pct_net === null ? '—' : fmtSignedPct(t.return_pct_net, 2)}
          tone={toneOf(t.return_pct_net)}
          sub={
            t.unmeasured_days > 0
              ? `${t.unmeasured_days} ${t.unmeasured_days === 1 ? 'day' : 'days'} not measured`
              : `Days added · ${words}`
          }
          tooltip="Each day’s profit after fees over the balance its trades were sized on, added up. It is the Total Return on Performance Analytics for the same dates. A day with no balance on record is left out, never counted as 0%."
        />
        <MetricTile
          label="Trades"
          icon={Activity}
          value={t.trades.toLocaleString()}
          sub={t.trades === 0 ? `None closed · ${words}` : `${t.wins_net} won · ${t.losses_net} lost`}
        />
        <MetricTile
          label="Win rate"
          icon={Target}
          value={t.win_rate_net === null ? '—' : `${t.win_rate_net.toFixed(1)}%`}
          sub="After fees"
          tooltip="Winning trades out of the trades that won or lost, after exchange fees. A trade that closed at exactly 0 is neither."
        />
        {open ? (
          <MetricTile
            label="Open now"
            icon={Layers}
            value={open.count.toLocaleString()}
            sub={open.count === 0 ? 'Nothing open' : `${fmtSignedMoney(open.unrealized_pnl)} open profit`}
            subTone={open.count === 0 ? '' : toneOf(open.unrealized_pnl)}
          />
        ) : (
          // A read-only collaborator may not read positions, only their total.
          <MetricTile
            label="Open profit now"
            icon={Layers}
            value={fmtSignedMoney(summary.unrealized_pnl)}
            tone={toneOf(summary.unrealized_pnl)}
            sub="From open positions"
          />
        )}
      </div>
    </section>
  )
}
