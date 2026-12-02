import { useMemo } from 'react'
import { ListChecks } from 'lucide-react'
import DataState from '../../dashboard/DataState'
import UserTradesCard from './UserTradesCard'
import { positionInScope, scopeKey, tradeInScope, type TradeScope } from '../../../lib/tradeScope'
import type { AdminPositionsData, AdminUserAccount } from '../../../types/admin'

interface UserAnalyticsTradesProps {
  /** Every position and closed trade the user ever had (all exchanges). */
  data: AdminPositionsData | null
  loading: boolean
  error: unknown
  onRetry: () => void
  /** The user's exchange accounts, disconnected ones included. */
  accounts: AdminUserAccount[]
  /** The view the Analytics filters pick. */
  scope: TradeScope
  /** Closed trades the API measured in that view — what the list should hold. */
  measuredTrades: number
}

/**
 * "Trades in this view" — the open positions and closed trades behind the
 * Performance Analytics figures, under them on the admin's read of one user
 * (2026-12-02, Dima: "under the users I cannot find the trades themselves").
 *
 * It follows the page's filters with the API's own rules (`lib/tradeScope`)
 * and lists only CONNECTED accounts' rows, because Analytics measures those
 * alone (`UserStatsService::displayAccounts`) — so the closed list holds the
 * same trades the figures above were computed from. A disconnected account's
 * trades are left out, said, and listed on the Positions tab.
 */
export default function UserAnalyticsTrades({
  data,
  loading,
  error,
  onRetry,
  accounts,
  scope,
  measuredTrades,
}: UserAnalyticsTradesProps) {
  // Ids repeat across the per-exchange tables, so a key is exchange + id.
  const view = useMemo(() => {
    if (!data) return null
    const connected = new Set(
      accounts.filter((a) => !a.deleted_at).map((a) => `${a.exchange}:${a.id}`),
    )
    const isConnected = (exchange: string | undefined, accountId: number | null) =>
      accountId !== null && connected.has(`${exchange ?? 'binance'}:${accountId}`)
    const inScope = data.trades.filter((t) => tradeInScope(t, scope))
    return {
      positions: data.positions.filter(
        (p) => isConnected(p.exchange, p.account_id) && positionInScope(p, scope),
      ),
      trades: inScope.filter((t) => isConnected(t.exchange, t.account_id)),
      leftOut: inScope.filter((t) => !isConnected(t.exchange, t.account_id)).length,
    }
  }, [data, scope, accounts])

  const header = (
    <div className="mb-3.5 flex items-start gap-2.5">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border border-accent-line bg-accent-soft text-accent">
        <ListChecks size={16} />
      </span>
      <div className="min-w-0">
        <div className="font-display text-[15px] font-extrabold">Trades in this view</div>
        <div className="mt-px text-[12px] text-muted">
          The trades behind the figures above. They follow the exchange, dates, tickers and
          strategies picked at the top.
        </div>
      </div>
    </div>
  )

  if (!view) {
    return (
      <div className="rounded-card border border-border bg-surface px-5 py-[18px]">
        {header}
        <DataState loading={loading} error={error} onRetry={onRetry} label="trades" />
      </div>
    )
  }

  const notes: string[] = []
  if (scope.from || scope.to || scope.strategies.length > 0) {
    notes.push('Dates and strategies narrow closed trades; open positions follow the exchange and tickers only.')
  }
  if (view.leftOut > 0) {
    notes.push(
      `${view.leftOut} closed trade${view.leftOut === 1 ? '' : 's'} from a disconnected account ${view.leftOut === 1 ? 'is' : 'are'} not in these figures. The Positions tab lists ${view.leftOut === 1 ? 'it' : 'them'}.`,
    )
  }
  // The list and the figures are built by two different reads; say so if
  // they ever disagree rather than let a count quietly differ.
  if (view.trades.length !== measuredTrades) {
    notes.push(`The figures above count ${measuredTrades} closed trades; this list has ${view.trades.length}.`)
  }

  return (
    <UserTradesCard
      positions={view.positions}
      trades={view.trades}
      viewKey={scopeKey(scope)}
      initialTab="closed"
      header={header}
      note={notes.length > 0 ? notes.join(' ') : undefined}
    />
  )
}
