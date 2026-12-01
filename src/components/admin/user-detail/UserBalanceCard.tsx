import { Wallet } from 'lucide-react'
import MetricTile, { type Tone } from '../../analytics/MetricTile'
import { EXCHANGE_META } from '../../exchanges/meta'
import { fmtMoney, fmtSignedMoney, fmtSignedPct } from '../../../lib/format'
import type { AdminUserSummary } from '../../../types/admin'

const toneOf = (n: number): Tone => (n < 0 ? 'neg' : 'pos')

interface UserBalanceCardProps {
  summary: AdminUserSummary | null
  loading: boolean
}

/**
 * Headline balance + the 5 P&L / commission stats. Figures come from LIVE
 * accounts only, on the exchange(s) the page's pill names, so they match
 * what the user sees on their own dashboard under the same pill.
 */
export default function UserBalanceCard({
  summary,
  loading,
}: UserBalanceCardProps) {
  // The closed trades' return: the API's days added (one computation, 2026-12-01).
  const allPct = summary?.returns?.all.pct ?? null
  const scope =
    summary && summary.exchange !== 'all'
      ? EXCHANGE_META[summary.exchange].label
      : null

  return (
    <section className="mb-stack rounded-card border border-border bg-surface p-card">
      <div className="mb-3.5 flex items-center gap-2.5">
        <span className="grid h-7 w-7 flex-none place-items-center rounded-[9px] border border-accent-line bg-accent-soft text-accent">
          <Wallet size={16} />
        </span>
        <div>
          <div className="font-display text-[15px] font-extrabold">
            Balance / Equity
          </div>
          <div className="mt-px text-[12px] text-muted">
            {scope ? `${scope} accounts` : 'Live accounts'} — matches the
            user's own dashboard
          </div>
        </div>
      </div>

      {!summary ? (
        <div className="grid min-h-[140px] place-items-center text-[13px] text-muted">
          {loading ? 'Loading stats…' : 'Could not load this user’s stats.'}
        </div>
      ) : scope && summary.accounts === 0 ? (
        // Zero accounts under a venue filter means "nothing connected there",
        // which must not read as a $0.00 equity — that looks like a wiped
        // account.
        <div className="grid min-h-[140px] place-items-center rounded-row border border-dashed border-border bg-surface2 px-4 text-center text-[13px] text-muted">
          No {scope} account connected — nothing to show for this exchange.
        </div>
      ) : (
        <>
          <div className="font-mono text-[30px] font-extrabold tracking-[-0.5px] max-[560px]:text-[26px]">
            {fmtMoney(summary.balance)}
          </div>

          <div
            className={`mt-4 grid grid-cols-2 gap-2.5 border-t border-hair pt-4 sm:grid-cols-3 ${summary.commissions ? 'xl:grid-cols-5' : ''}`}
          >
            <MetricTile
              label="Total P&L"
              value={fmtSignedMoney(summary.total_pnl)}
              tone={toneOf(summary.total_pnl)}
              sub={allPct === null ? undefined : `${fmtSignedPct(allPct, 2)} on closed trades`}
              subTone={toneOf(allPct ?? 0)}
            />
            <MetricTile
              label="Unrealized P&L"
              value={fmtSignedMoney(summary.unrealized_pnl)}
              tone={toneOf(summary.unrealized_pnl)}
              sub="From open positions"
            />
            <MetricTile
              label="Realized P&L"
              value={fmtSignedMoney(summary.realized_pnl)}
              tone={toneOf(summary.realized_pnl)}
              sub="From closed positions"
            />
            {/* Invoice figures — absent for a read-only collaborator. */}
            {summary.commissions && (
              <>
                {/* Until 2026-11-11 this summed invoices FOR the running month,
                    which only exist once it ends — so it always read $0.00. */}
                <MetricTile
                  label="Fee this month so far"
                  value={
                    summary.commissions.month_estimate == null
                      ? '—'
                      : fmtMoney(summary.commissions.month_estimate)
                  }
                  tone="accent"
                  sub={lastInvoiceLine(summary.commissions.last_invoice)}
                  tooltip={
                    summary.commissions.month_estimate_note ??
                    'What would be billed if the month ended now.'
                  }
                />
                <MetricTile
                  label="All-time commission"
                  value={fmtMoney(summary.commissions.all_time)}
                  tone="accent"
                  sub={`${fmtMoney(summary.commissions.all_time_paid)} collected`}
                />
              </>
            )}
          </div>
        </>
      )}
    </section>
  )
}

/** "Last: $24.04 Oct · paid (Stripe)" — the bill before this month's. */
function lastInvoiceLine(last: NonNullable<AdminUserSummary['commissions']>['last_invoice']): string {
  if (!last) return 'No invoice yet'
  const month = new Date(`${last.month_year}-01T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })
  const via = last.kind === 'card' ? ' (Stripe)' : last.kind === 'crypto' ? ' (crypto)' : last.kind === 'manual' ? ' (by hand)' : ''
  const state = last.status === 'paid' ? `paid${via}` : last.status === 'overdue' ? 'OVERDUE' : 'unpaid'
  return `Last: ${fmtMoney(last.total_fee)} ${month} · ${state}`
}
