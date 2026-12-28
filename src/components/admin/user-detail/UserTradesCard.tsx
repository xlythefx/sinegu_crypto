import { useMemo, useState, type ReactNode } from 'react'
import ActivePositionsTable from '../../positions/ActivePositionsTable'
import ClosedPositionsTable from '../../positions/ClosedPositionsTable'
import CloseSourceChip, { OUTSIDE_CLOSE_EXPLAINED } from '../positions/CloseSourceChip'
import { toActiveRow, toClosedRow } from './adapters'
import { matchesClosedBy, type ClosedByFilter } from '../../../lib/adminPositionRows'
import type { AdminOpenPosition, AdminPastTrade } from '../../../types/admin'

export type TradesTab = 'active' | 'closed'

const SEG = 'flex gap-[3px] rounded-seg border border-hair bg-surface2 p-1'
const SEG_BTN = 'font-body rounded-btn border py-[7px] px-[13px] text-[12.5px]'
const SEG_ON = 'bg-surface border-border text-text font-bold'
const SEG_OFF = 'border-transparent bg-transparent text-muted font-semibold'
const COUNT =
  'ml-2 inline-flex h-[18px] min-w-5 items-center justify-center rounded-pill border border-accent-line bg-accent-soft px-[5px] font-mono text-[10.5px] font-semibold text-accent'

const CLOSED_BY: { value: ClosedByFilter; label: string; title?: string }[] = [
  { value: 'all', label: 'All', title: 'Every closed trade, including older ones that were never judged' },
  { value: 'outside', label: 'Outside the bot', title: OUTSIDE_CLOSE_EXPLAINED },
  { value: 'bot', label: 'By the bot', title: 'Closed by the bot: a TradingView exit, a retry or an admin’s manual close' },
]

interface UserTradesCardProps {
  /** Open positions to list — already narrowed to the view by the caller. */
  positions: AdminOpenPosition[]
  /** Closed trades to list, newest first — already narrowed too. */
  trades: AdminPastTrade[]
  /** Changes whenever the caller's view changes: the closed list goes back to page 1. */
  viewKey: string
  /** Which list opens first. */
  initialTab?: TradesTab
  /** The list shown, when the caller switches it too (picking dates opens Closed). */
  tab?: TradesTab
  onTab?: (next: TradesTab) => void
  /** "Closed by", when the caller's own figures follow it (the Trades tab). */
  closedBy?: ClosedByFilter
  onClosedBy?: (next: ClosedByFilter) => void
  /** Title row above the switch (the Analytics tab names the list there). */
  header?: ReactNode
  /** A line under the switch, e.g. what the dates do and do not narrow. */
  note?: ReactNode
}

/**
 * One user's open positions and closed trades behind an Active / Closed
 * switch, the closed side paginated 10 a page with a "Closed by" filter.
 * Shared by the profile's Trades tab and the trades list under its
 * Performance Analytics (2026-12-02): each caller decides which rows are in
 * view, this card only lists them.
 */
export default function UserTradesCard({
  positions,
  trades,
  viewKey,
  initialTab = 'active',
  tab: shownTab,
  onTab,
  closedBy: shownClosedBy,
  onClosedBy,
  header,
  note,
}: UserTradesCardProps) {
  const [ownTab, setOwnTab] = useState<TradesTab>(initialTab)
  const tab = shownTab ?? ownTab
  const setTab = onTab ?? setOwnTab
  const [ownClosedBy, setOwnClosedBy] = useState<ClosedByFilter>('all')
  const closedBy = shownClosedBy ?? ownClosedBy
  const setClosedBy = onClosedBy ?? setOwnClosedBy
  // The page belongs to the view it was turned in: a new view (or a new
  // "Closed by") starts again at page 1, with no effect to reset it.
  const [paging, setPaging] = useState({ key: '', page: 1 })
  const pageKey = `${viewKey}|${closedBy}`
  const page = paging.key === pageKey ? paging.page : 1
  const setPage = (next: number) => setPaging({ key: pageKey, page: next })

  const active = useMemo(() => positions.map(toActiveRow), [positions])
  // The shared trader table has no slot for a per-row tag, so "who closed
  // it" is a filter here: "Outside the bot" lists exactly those trades.
  const closed = useMemo(
    () => trades.filter((t) => matchesClosedBy(t, closedBy)).map(toClosedRow),
    [trades, closedBy],
  )
  const outsideCount = useMemo(
    () => trades.filter((t) => t.close_source === 'outside').length,
    [trades],
  )

  return (
    <div className="rounded-card border border-border bg-surface px-5 py-[18px]">
      {header}
      <div className="mb-3.5 flex flex-wrap items-center gap-2.5">
        {/* who closed it — Closed tab only (an open position has no closer) */}
        {tab === 'closed' && (
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-faint">
              Closed by
            </span>
            <div
              className={`${SEG} max-w-full overflow-x-auto`}
              role="group"
              aria-label="Filter by who closed the trade"
            >
              {CLOSED_BY.map(({ value, label, title }) => (
                <button
                  key={value}
                  type="button"
                  className={`${SEG_BTN} whitespace-nowrap ${closedBy === value ? SEG_ON : SEG_OFF}`}
                  title={title}
                  aria-pressed={closedBy === value}
                  onClick={() => setClosedBy(value)}
                >
                  {label}
                  {value === 'outside' && <span className={COUNT}>{outsideCount}</span>}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className={`${SEG} ml-auto max-w-full overflow-x-auto`}>
          {(
            [
              ['active', 'Active Positions', active.length],
              ['closed', 'Closed Positions', closed.length],
            ] as const
          ).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              className={`${SEG_BTN} whitespace-nowrap ${tab === key ? SEG_ON : SEG_OFF}`}
              onClick={() => setTab(key)}
            >
              {label}
              <span className={COUNT}>{count}</span>
            </button>
          ))}
        </div>
      </div>

      {note && <div className="mb-3.5 text-[12px] text-muted">{note}</div>}

      {/* keyed re-mount replays the reveal on tab / filter / page switch */}
      <div
        key={`${tab}-${pageKey}-${page}`}
        className="animate-[fadeup_0.35s_ease-out]"
      >
        {tab === 'active' ? (
          <ActivePositionsTable rows={active} showStrategy={positions.some((p) => p.strategy !== undefined)} />
        ) : (
          <>
            {closedBy === 'outside' && closed.length > 0 && (
              <p className="mb-3.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12.5px] text-muted">
                <CloseSourceChip source="outside" />
                <span className="min-w-0">{OUTSIDE_CLOSE_EXPLAINED}</span>
              </p>
            )}
            <ClosedPositionsTable
              trades={closed}
              page={page}
              onPageChange={setPage}
              whose="their"
              closedAtLabel="Closed At (UTC)"
            />
          </>
        )}
      </div>
    </div>
  )
}
