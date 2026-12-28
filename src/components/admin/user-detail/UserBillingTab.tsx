import { Coins } from 'lucide-react'
import CardHeader from '../../analytics/CardHeader'
import MetricTile from '../../analytics/MetricTile'
import UserInvoicesTab from './UserInvoicesTab'
import UserReferralsTable from './UserReferralsTable'
import UserSettingsCard from './UserSettingsCard'
import { fmtMoney } from '../../../lib/format'
import type { AdminUserDetail, AdminUserSummary } from '../../../types/admin'
import type { ExchangePillValue } from './ExchangeFilterPill'

interface UserBillingTabProps {
  uniId: string
  user: AdminUserDetail
  /** The page's exchange pill: fees and invoices are per exchange. */
  exchange: ExchangePillValue
  summary: AdminUserSummary | null
  summaryLoading: boolean
  /** Bumped by the page's Refresh: re-reads the invoices and referrals too. */
  version: number
  /** Called after a fee or status change (re-reads the profile). */
  onUpdated: () => void
}

/**
 * Everything about money owed and charged, in one tab (2026-12-28): the fee
 * building up this month, every invoice, the person's fee shares and
 * suspend, and who they referred. These sat at the bottom of a long Overview
 * and in an Invoices tab of their own. Full admins only: every read here is
 * refused to a read-only collaborator.
 */
export default function UserBillingTab({ uniId, user, exchange, summary, summaryLoading, version, onUpdated }: UserBillingTabProps) {
  const c = summary?.commissions
  return (
    <div className="flex flex-col gap-stack">
      <div className="grid grid-cols-2 gap-stack max-[1100px]:grid-cols-1">
        <section className="flex flex-col rounded-card border border-border bg-surface p-card">
          <CardHeader
            icon={Coins}
            title="Fees"
            subtitle="What this month would bill if it ended now, and everything billed so far"
          />
          {!c ? (
            <div className="grid min-h-[120px] flex-1 place-items-center text-[13.5px] text-muted">
              {summaryLoading ? 'Loading fees…' : 'Could not load the fees.'}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 max-[420px]:grid-cols-1">
              {/* Never the sum of invoices FOR the running month: none exists
                  until it ends, so that always read $0.00 (2026-11-11). */}
              <MetricTile
                label="Fee this month so far"
                value={c.month_estimate == null ? '—' : fmtMoney(c.month_estimate)}
                tone="accent"
                sub={lastInvoiceLine(c.last_invoice)}
                tooltip={c.month_estimate_note ?? 'What would be billed if the month ended now.'}
              />
              <MetricTile
                label="All-time commission"
                value={fmtMoney(c.all_time)}
                tone="accent"
                sub={`${fmtMoney(c.all_time_paid)} collected`}
              />
            </div>
          )}
        </section>
        <UserReferralsTable uniId={uniId} version={version} />
      </div>

      <UserInvoicesTab
        uniId={uniId}
        exchange={exchange}
        version={version}
        user={{ name: user.name || null, email: user.email || null }}
      />

      <UserSettingsCard user={user} onUpdated={onUpdated} />
    </div>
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
