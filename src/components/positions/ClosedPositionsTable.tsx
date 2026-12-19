import { useEffect } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { fmtQty } from '../../lib/format'
import EntryExitCell from './EntryExitCell'
import FeeLine from './FeeLine'
import SideTag from './SideTag'
import StreakTag from './StreakTag'
import CloseSourceChip from '../admin/positions/CloseSourceChip'
import type { ClosedTrade } from './types'

export const ITEMS_PER_PAGE = 10

const TH = 'text-left text-[11px] font-bold tracking-[0.04em] uppercase text-faint py-2.5 px-3 border-b border-hair whitespace-nowrap'
const TD = 'py-3 px-3 border-b border-hair align-middle'
const PAG_BTN =
  'flex items-center gap-1 h-8 px-3 border border-border rounded-btn bg-surface text-text text-[12px] font-semibold cursor-pointer font-body disabled:opacity-45 disabled:cursor-not-allowed enabled:hover:border-accent-line enabled:hover:bg-accent-soft'

interface Props {
  trades: ClosedTrade[]
  page: number
  onPageChange: (next: number) => void
  /**
   * Whose trades these are, for the footer: 'your' on the trader's own page,
   * 'their' when an admin reads one user's (the admin profile, 2026-12-02 —
   * it said "matching your exchange account" to the admin).
   */
  whose?: 'your' | 'their'
  /** The time column's header ("Closed At"; the admin profile shows UTC). */
  closedAtLabel?: string
}

function tickerInitials(ticker: string) {
  return ticker.split('/')[0].slice(0, 3)
}

/** Closed positions table with pagination:
 *  Ticker (+ LONG/SHORT) · Entry / Exit · Strategy · P&L · Sizing (size + streak pill) · Closed At. */
export default function ClosedPositionsTable({
  trades,
  page,
  onPageChange,
  whose = 'your',
  closedAtLabel = 'Closed At',
}: Props) {
  const totalPages = Math.max(1, Math.ceil(trades.length / ITEMS_PER_PAGE))
  // The list can shrink under the page being shown (the top-bar exchange
  // changes, a refetch drops rows). Page 3 of a list that now has one page
  // read "No trades found… Showing 21–5 of 5" with no pager to go back.
  const current = Math.min(Math.max(1, page), totalPages)
  useEffect(() => {
    if (current !== page) onPageChange(current)
  }, [current, page, onPageChange])
  const start = (current - 1) * ITEMS_PER_PAGE
  const visible = trades.slice(start, start + ITEMS_PER_PAGE)

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr>
              <th className={TH}>Ticker</th>
              <th className={TH}>Entry / Exit</th>
              <th className={TH}>Strategy</th>
              <th className={TH}>P&L</th>
              <th className={TH}>Sizing</th>
              <th className={`${TH} max-[900px]:hidden`}>{closedAtLabel}</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td colSpan={6} className="py-7 px-3">
                  {/* Pinned to the visible edge: centred in a table wider
                      than a phone, the sentence was cut off. */}
                  <div className="sticky left-0 max-w-[calc(100vw-7.5rem)] text-center text-muted text-[13px] sm:max-w-none">
                    No trades found matching the selected filters.
                  </div>
                </td>
              </tr>
            )}
            {visible.map((t, i) => {
              const positive = t.pnl >= 0
              // Exactly zero is neither a gain nor a loss.
              const tone = t.pnl > 0 ? 'text-green' : t.pnl < 0 ? 'text-red' : 'text-muted'
              return (
                <tr
                  key={`${t.ticker}-${t.closedAt}-${i}`}
                  className="transition-colors hover:bg-surface2"
                >
                  <td className={TD}>
                    <div className="flex items-center gap-[9px] whitespace-nowrap">
                      <span className="inline-flex items-center justify-center w-[30px] h-[30px] rounded-[9px] bg-accent-soft border border-accent-line text-accent text-[9.5px] font-semibold flex-none font-mono">
                        {tickerInitials(t.ticker)}
                      </span>
                      <span className="flex flex-col gap-px">
                        <span className="font-bold">{t.ticker}</span>
                        <SideTag side={t.side} />
                      </span>
                    </div>
                    {/* Admin user detail only (the trader adapters never set it);
                        under the ticker because Closed At hides on phones. */}
                    {t.closeSource === 'outside' && (
                      <div className="mt-1.5 pl-[39px]">
                        <CloseSourceChip source={t.closeSource} />
                      </div>
                    )}
                  </td>
                  <td className={TD}>
                    <EntryExitCell entry={t.entryPrice} exit={t.exitPrice} align="start" />
                  </td>
                  <td className={`${TD} text-muted text-[12.5px]`}>{t.strategy}</td>
                  <td className={TD}>
                    <div className="flex flex-col gap-0.5">
                      {t.pending ? (
                        <span
                          className="text-[12px] font-semibold text-faint"
                          title="The exchange has not reported this trade's result yet. It fills in within a few minutes."
                        >
                          Result pending
                        </span>
                      ) : (
                        <span className={`text-[13px] font-bold font-mono ${tone}`}>
                          {positive ? '+' : '−'}${Math.abs(t.pnl).toFixed(2)}
                        </span>
                      )}
                      {t.pnlPct !== null && (
                        <span className={`text-[11px] font-semibold font-mono ${tone}`}>
                          {t.pnlPct < 0 ? '−' : '+'}
                          {Math.abs(t.pnlPct).toFixed(2)}%
                        </span>
                      )}
                      <FeeLine fee={t.fee} source={t.feeSource} />
                    </div>
                  </td>
                  <td className={`${TD} whitespace-nowrap`}>
                    {t.qty ? (
                      <span className="font-mono text-[13px] font-semibold">
                        {fmtQty(Math.abs(t.qty))}{' '}
                        <span className="text-faint text-[11px] font-normal">{t.ticker.split('/')[0]}</span>
                      </span>
                    ) : (
                      <span className="text-faint">—</span>
                    )}
                    <StreakTag streak={t.streak} />
                  </td>
                  <td className={`${TD} text-muted text-[12.5px] font-mono max-[900px]:hidden`}>
                    {t.closedAt}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {trades.length > 0 && (
        <div className="flex flex-col items-center gap-2 pt-3.5">
          <span className="text-[11.5px] text-faint text-center">
            Showing {start + 1}–{Math.min(start + ITEMS_PER_PAGE, trades.length)}{' '}
            of {trades.length}
            <span className="block pt-1">
              P&amp;L is shown after exchange fees (commission and funding),
              matching {whose} exchange account. Fees marked est. are estimated
              until the exchange&apos;s receipts are matched.
            </span>
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                className={PAG_BTN}
                disabled={current === 1}
                onClick={() => onPageChange(Math.max(1, current - 1))}
              >
                <ChevronLeft size={14} />
                Previous
              </button>
              <span className="text-[12px] text-muted">
                Page {current} of {totalPages}
              </span>
              <button
                type="button"
                className={PAG_BTN}
                disabled={current === totalPages}
                onClick={() => onPageChange(Math.min(totalPages, current + 1))}
              >
                Next
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      )}
    </>
  )
}
