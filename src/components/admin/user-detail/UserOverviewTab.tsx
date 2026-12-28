import { useCallback } from 'react'
import AdminPnlCalendar from '../AdminPnlCalendar'
import UserAccountCards from './UserAccountCards'
import UserCapitalFlow from './UserCapitalFlow'
import UserOpenPositionsCard from './UserOpenPositionsCard'
import UserPerformanceChart from './UserPerformanceChart'
import UserScoreStrip from './UserScoreStrip'
import UserSignalsLine from './UserSignalsLine'
import UserStrategyBoard from './UserStrategyBoard'
import { useApiData } from '../../../hooks/useApiData'
import { getAdminUserScoreboard } from '../../../services/admin'
import { periodRange, type ScorePeriod } from '../../../lib/userScoreboard'
import type { AdminUserDetail, AdminUserSummary, DailyPnlMap } from '../../../types/admin'
import type { ExchangePillValue } from './ExchangeFilterPill'

interface UserOverviewTabProps {
  uniId: string
  user: AdminUserDetail
  exchange: ExchangePillValue
  period: ScorePeriod
  onPeriod: (next: ScorePeriod) => void
  summary: AdminUserSummary | null
  summaryLoading: boolean
  days: DailyPnlMap | null
  fetchDays: () => Promise<DailyPnlMap>
  /** A read-only collaborator: no accounts, positions or signals. */
  readOnly: boolean
  /** More than one exchange is in view, so rows say which one they are on. */
  manyExchanges: boolean
  /** Bumped by the page's Refresh: re-reads the scoreboard too. */
  version: number
  onOpenTrades: () => void
  onOpenSignals: () => void
}

/**
 * A user's first screen (2026-12-28): the account in six numbers, then each
 * strategy with its coins, then what is open now. The profit curve, the
 * calendar, the exchange accounts and the transfers follow; billing and the
 * signal list moved to their own tabs.
 *
 * It owns the scoreboard read (one request feeds the strip, the strategy
 * table and the open positions), so the other tabs never make it. The
 * period narrows closed trades only: balance and open positions are "now".
 */
export default function UserOverviewTab({
  uniId,
  user,
  exchange,
  period,
  onPeriod,
  summary,
  summaryLoading,
  days,
  fetchDays,
  readOnly,
  manyExchanges,
  version,
  onOpenTrades,
  onOpenSignals,
}: UserOverviewTabProps) {
  const range = periodRange(period)
  const fetchBoard = useCallback(
    () => getAdminUserScoreboard(uniId, exchange, range),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` is the re-read trigger; the range is its two strings
    [uniId, exchange, range.from, range.to, version],
  )
  const { data: board, loading: boardLoading } = useApiData(fetchBoard, [fetchBoard])
  // Figures already on screen while a newer period is on its way.
  const updating = boardLoading && board !== null
  const open = board?.open_positions ?? []

  // Suspended AND nothing connected: every stat below is an empty zero, so the
  // cards are greyed out rather than reading like a real $0.00 account. A
  // collaborator's payload has no account list, so this needs `accounts`.
  const dormant =
    user.status === 'suspended' && user.accounts !== undefined && !user.accounts.some((a) => !a.deleted_at)

  return (
    <>
      {dormant && (
        <p className="mb-3 rounded-[10px] border border-dashed border-border bg-surface2 px-3.5 py-2.5 text-[12.5px] text-muted">
          Suspended, with no exchange account connected. These figures have nothing to measure.
        </p>
      )}
      <div
        className={dormant ? 'pointer-events-none select-none opacity-45 grayscale' : ''}
        aria-disabled={dormant || undefined}
      >
        <UserScoreStrip
          summary={summary}
          board={board}
          period={period}
          loading={summaryLoading || boardLoading}
          updating={updating}
        />

        <UserStrategyBoard
          uniId={uniId}
          board={board}
          period={period}
          loading={boardLoading}
          updating={updating}
          onShowAllTime={() => onPeriod('all')}
        />

        {board && open.length > 0 && (
          <UserOpenPositionsCard
            positions={open}
            unrealized={board.open?.unrealized_pnl ?? 0}
            trading={board.trading}
            showExchange={manyExchanges && exchange === 'all'}
            onSeeTrades={onOpenTrades}
          />
        )}

        <div className="mb-stack">
          <UserPerformanceChart days={days ?? {}} initialDeposit={summary?.capital_flow.initial_deposit ?? 0} />
        </div>

        <div className="mb-stack">
          <AdminPnlCalendar
            fetchDays={fetchDays}
            subtitle={`Daily results for ${user.name || 'this user'} · click a day for its trades`}
            aosDelay={0}
          />
        </div>

        <div className={`mb-stack grid gap-stack max-[1100px]:grid-cols-1 ${readOnly ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {!readOnly && <UserAccountCards accounts={user.accounts ?? []} exchange={exchange} />}
          <UserCapitalFlow summary={summary} loading={summaryLoading} />
        </div>

        {/* Is the bot trading for them: the tally here, each signal in Activity (full admins). */}
        {!readOnly && <UserSignalsLine uniId={uniId} version={version} onOpen={onOpenSignals} />}
      </div>
    </>
  )
}
