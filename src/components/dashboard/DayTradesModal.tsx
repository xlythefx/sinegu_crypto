import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronLeft, ChevronRight, Pencil, RadioTower, Trash2, X } from 'lucide-react'
import { displaySymbol } from '../../lib/chart'
import { fmtCoinSize } from '../../lib/assetSizing'
import {
  fmtDateTime,
  fmtDateTimeUtc,
  fmtMediumDate,
  fmtMoney,
  fmtSignedMoney,
  fmtSignedPct,
} from '../../lib/format'
import { useTapUnlock } from '../../hooks/useTapUnlock'
import type { DayPnl, DayTrade } from '../../types/dashboard'
import FeeLine from '../positions/FeeLine'
import { Pill } from '../ui/Pill'
import { EXCHANGE_META } from '../exchanges/meta'

/** A trade the popup can list: the dashboard's own DayTrade, or a lighter row
 *  from a page that pools several accounts and has no size for it (the admin
 *  strategy page) — `name` / `owner_role` then say whose trade it was. */
export type DayTradesModalTrade = Omit<DayTrade, 'position_amt'> & {
  /** Null = no size on record; the line then shows the close time alone. */
  position_amt: number | null
  name?: string | null
  owner_role?: string | null
}

/** The day the popup describes, with whichever trade shape the page has. */
export type DayTradesModalDay<T extends DayTradesModalTrade> = Omit<DayPnl, 'trades'> & {
  trades: T[]
}

/** Trades shown per page — a busy day can close 30+, which is unreadable in one list. */
const PAGE_SIZE = 5

/** The edit / delete icons are hidden even for accounts allowed to use them,
 *  and appear only after the ticker label is tapped this many times inside
 *  the window — an easter egg, so a closed-trade row (permanent, and read by
 *  invoicing and the public track record) is never one stray click away. */
const UNLOCK_TAPS = 8
const UNLOCK_WINDOW_MS = 3000

const pageBtn =
  'inline-flex items-center gap-1 h-8 px-3 rounded-btn border border-border bg-surface2 text-[12px] font-semibold text-text cursor-pointer transition-colors hover:enabled:border-accent hover:enabled:text-accent disabled:opacity-40 disabled:cursor-not-allowed'

const rowBtn =
  'inline-grid place-items-center w-[30px] h-[30px] rounded-btn border border-border bg-surface text-muted cursor-pointer transition-colors hover:bg-surface2 hover:text-text'
const rowBtnDanger = `${rowBtn} hover:!border-[color-mix(in_srgb,var(--red)_40%,transparent)] hover:!bg-[color-mix(in_srgb,var(--red)_12%,transparent)] hover:!text-red`

interface DayTradesModalProps<T extends DayTradesModalTrade> {
  /** ISO date (YYYY-MM-DD) of the selected day, or null when closed. */
  date: string | null
  day: DayTradesModalDay<T> | null
  onClose: () => void
  /** Admin-only: allow per-trade edit / delete. Both handlers are required
   *  with it — the icons appear here, inside the day's list, because a single
   *  trade is the only thing they can act on (a calendar cell is a whole day).
   *  Allowed is not shown: the icons stay hidden until the tap gesture
   *  ({@link UNLOCK_TAPS}) unlocks them, and re-lock when the popup closes. */
  canManage?: boolean
  onEditTrade?: (trade: T) => void
  onDeleteTrade?: (trade: T) => void
  /** Print close times in UTC and say so, for a calendar whose cells are UTC
   *  days: in the reader's zone a 23:00 UTC close would read as the next day
   *  inside the cell it counts toward. */
  utcTimes?: boolean
  /** Which profit leads: after exchange fees (default) or before them — the
   *  page's "Profit shown" switch. The header's total, %, wins and losses and
   *  every trade's figure follow it; the other basis stays as a second line.
   *  Until 2026-12-19 the popup was always after fees, so on "Before fees" a
   *  green cell opened onto "0W / 1L · −$2.07". */
  basis?: 'net' | 'gross'
  /** Admin-only: where "See this day's signals" goes (the Signal Log on the
   *  same UTC day) — why an account is missing from a close is there. Only
   *  pass it to someone who may open the Signal Log. */
  signalsHref?: string
}

/** Modal listing every trade closed on a given day (asset, side, P&L),
 *  paged {@link PAGE_SIZE} at a time. */
export default function DayTradesModal<T extends DayTradesModalTrade>({
  date,
  day,
  onClose,
  canManage = false,
  onEditTrade,
  onDeleteTrade,
  utcTimes = false,
  basis = 'net',
  signalsHref,
}: DayTradesModalProps<T>) {
  const [page, setPage] = useState(0)
  // Re-locks on close and on switching day: `date` is the popup's identity.
  const { unlocked, tap } = useTapUnlock(UNLOCK_TAPS, UNLOCK_WINDOW_MS, date)
  const showManage = canManage && unlocked

  useEffect(() => {
    if (!date) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [date, onClose])

  // Reopening on another day must start at page 1, never mid-list.
  useEffect(() => setPage(0), [date])

  if (!date || !day) return null

  const pageCount = Math.max(1, Math.ceil(day.trades.length / PAGE_SIZE))
  // Clamp: the day's trade list can shrink under us on a refetch.
  const current = Math.min(page, pageCount - 1)
  const start = current * PAGE_SIZE
  const visible = day.trades.slice(start, start + PAGE_SIZE)

  // The day on the basis that leads, and on the other one for the line under it.
  const gross = basis === 'gross'
  const lead = gross
    ? { total: day.total_gross, pct: day.pct_gross, wins: day.wins_gross ?? day.wins, losses: day.losses_gross ?? day.losses }
    : { total: day.total, pct: day.pct, wins: day.wins, losses: day.losses }
  const other = gross ? day.total : day.total_gross
  /** A trade's figure on the leading basis; null = no result reported yet. */
  const tradePnl = (t: T): number | null =>
    t.realized_pnl === null ? null : gross ? t.realized_pnl + (t.exchange_fee ?? 0) : t.realized_pnl
  const tradePct = (t: T): number | null | undefined => (gross ? t.pct_gross : t.pct)

  return createPortal(
    <div
      className="fixed inset-0 bg-[rgba(0,0,0,0.55)] flex items-center justify-center z-[100] p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Trades for ${fmtMediumDate(date)}`}
    >
      <div
        className="w-full max-w-[520px] max-h-[85vh] overflow-y-auto bg-surface border border-border rounded-[18px] py-[22px] px-6 animate-[dtm-in_0.2s_cubic-bezier(0.2,0.7,0.2,1)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <div className="font-display text-[18px] font-extrabold">
              {fmtMediumDate(date)}
            </div>
            <div className="text-[12.5px] text-muted mt-[3px]">
              {day.trades.length} trade{day.trades.length === 1 ? '' : 's'} ·{' '}
              {lead.wins}W / {lead.losses}L ·{' '}
              {day.fees !== 0 ? (gross ? 'before fees' : 'after fees') : 'net'}{' '}
              <span
                className={`font-mono ${lead.total < 0 ? 'text-red' : lead.total > 0 ? 'text-green' : 'text-muted'}`}
              >
                {fmtSignedMoney(lead.total)}
                {lead.pct !== null && ` (${fmtSignedPct(lead.pct, 2)})`}
              </span>
            </div>
            {day.start_balance !== null && day.start_balance > 0 && (
              <div className="text-[11.5px] text-faint mt-[3px] font-mono">
                of {fmtMoney(day.start_balance)} balance at the start of the day
              </div>
            )}
            {/* The day the strategy had, before the exchange took its cut —
                the same three lines the calendar cell shows on hover, here
                for the tap that opened this on a phone. */}
            {day.fees !== 0 && (
              <div className="text-[11.5px] text-faint mt-[3px] font-mono">
                {gross ? 'after fees' : 'before fees'}{' '}
                <span className={other < 0 ? 'text-red' : 'text-green'}>
                  {fmtSignedMoney(other)}
                </span>
                {' · '}exchange fees {fmtSignedMoney(-day.fees)}
              </div>
            )}
            {utcTimes && (
              <div className="text-[11.5px] text-faint mt-[3px]">
                UTC day · close times in UTC
              </div>
            )}
          </div>
          <button
            type="button"
            className="inline-flex items-center justify-center w-[30px] h-[30px] rounded-btn border border-border bg-surface2 text-muted cursor-pointer flex-shrink-0 hover:text-text hover:border-accent"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <div
          key={current}
          className="flex flex-col gap-[9px] animate-[fadeup_0.35s_ease-out]"
        >
          {visible.map((t, i) => {
            const short = t.position_side === 'SHORT'
            const pnl = tradePnl(t)
            const pct = tradePct(t)
            return (
              <div
                className="flex items-center justify-between gap-3 py-3 px-[14px] border border-hair rounded-row bg-surface2"
                key={t.id ?? `${t.symbol}-${start + i}`}
              >
                {/* flex-1 from a zero basis: this side gives way first, so
                    the size line stays on one line whenever it fits. */}
                <div className="flex flex-1 items-center gap-[9px] flex-wrap">
                  {/* The tap target. No affordance on purpose; select-none so
                      a burst of clicks does not highlight the text. */}
                  <span
                    className="font-bold text-[14px] select-none"
                    onClick={canManage ? tap : undefined}
                  >
                    {displaySymbol(t.symbol)}
                  </span>
                  {t.position_side && (
                    <span
                      className={`font-mono text-[10px] font-semibold tracking-[0.06em] py-[2px] px-2 rounded-pill border ${
                        short
                          ? 'text-red border-[rgba(255,90,90,0.35)] bg-[rgba(255,90,90,0.08)]'
                          : 'text-green border-[rgba(47,214,122,0.35)] bg-[rgba(47,214,122,0.08)]'
                      }`}
                    >
                      {t.position_side}
                    </span>
                  )}
                  {t.strategy && (
                    <span className="text-[11.5px] text-faint">
                      {t.strategy}
                    </span>
                  )}
                  {/* Only a list pooling several accounts names owners. */}
                  {t.name && (
                    <span className="text-[11.5px] font-semibold text-muted">
                      {t.name}
                    </span>
                  )}
                  {t.owner_role === 'master' && (
                    <Pill tone="accent" size="xs">
                      Master
                    </Pill>
                  )}
                  {t.exchange && t.exchange !== 'binance' && (
                    <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-muted">
                      <i
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ background: EXCHANGE_META[t.exchange].color }}
                      />
                      {EXCHANGE_META[t.exchange].label}
                    </span>
                  )}
                </div>
                {/* May shrink: on a phone "2,100 SANTOS @ Nov 20, 02:15 PM"
                    is wider than the row, so size and time wrap apart. */}
                <div className="flex items-center gap-2.5">
                  <div className="flex flex-col items-end gap-[3px]">
                    <span className="flex flex-wrap justify-end gap-x-[0.6ch] text-right text-[11px] text-faint font-mono">
                      {t.position_amt !== null && (
                        <span className="whitespace-nowrap">{fmtCoinSize(t.position_amt, t.symbol)} @</span>
                      )}
                      <span className="whitespace-nowrap">
                        {utcTimes ? fmtDateTimeUtc(t.closed_at) : fmtDateTime(t.closed_at)}
                      </span>
                    </span>
                    {pnl === null ? (
                      // Closed, but the exchange has not reported its P&L yet.
                      <span className="text-[12.5px] font-semibold text-faint" title="The exchange has not reported this trade's result yet. It fills in within a few minutes.">
                        Result pending
                      </span>
                    ) : (
                      <span
                        className={`text-[14px] font-extrabold font-mono ${pnl < 0 ? 'text-red' : pnl > 0 ? 'text-green' : 'text-muted'}`}
                      >
                        {fmtSignedMoney(pnl)}
                        {/* What this trade added to the day's %: the trades add up to the cell. */}
                        {pct !== null && pct !== undefined && (
                          <span className="ml-1.5 text-[11px] font-bold opacity-80">{fmtSignedPct(pct, 2)}</span>
                        )}
                      </span>
                    )}
                    <FeeLine fee={t.exchange_fee} source={t.fee_source} align="end" />
                  </div>
                  {/* The admin editor writes binance_pastpositions by bare
                      id; a MEXC row with the same id is a different trade,
                      so the buttons stay off rows from any other table. */}
                  {showManage && (!t.exchange || t.exchange === 'binance') && (
                    <div className="flex items-center gap-1.5 pl-2.5 border-l border-hair animate-[fadeup_0.35s_ease-out]">
                      <button
                        type="button"
                        className={rowBtn}
                        title={`Edit trade #${t.id}`}
                        onClick={() => onEditTrade?.(t)}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className={rowBtnDanger}
                        title={`Delete trade #${t.id}`}
                        onClick={() => onDeleteTrade?.(t)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {pageCount > 1 && (
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-hair pt-3.5">
            <button
              type="button"
              className={pageBtn}
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
              aria-label="Previous trades"
            >
              <ChevronLeft size={14} />
              Prev
            </button>
            <span className="font-mono text-[11.5px] text-muted text-center">
              {start + 1}–{start + visible.length} of {day.trades.length}
            </span>
            <button
              type="button"
              className={pageBtn}
              disabled={current >= pageCount - 1}
              onClick={() => setPage(current + 1)}
              aria-label="Next trades"
            >
              Next
              <ChevronRight size={14} />
            </button>
          </div>
        )}

        {signalsHref && (
          <Link
            to={signalsHref}
            onClick={onClose}
            className="mt-4 flex items-center justify-between gap-3 rounded-row border border-hair bg-surface2 px-[14px] py-3 text-[13px] font-semibold text-text no-underline transition-colors hover:border-accent hover:text-accent"
          >
            <span className="flex items-center gap-2.5">
              <RadioTower size={15} className="flex-none text-muted" />
              <span>
                See this day&rsquo;s signals
                <span className="block text-[11.5px] font-normal text-muted">
                  Signal Log, same UTC day: why an account did or did not trade
                </span>
              </span>
            </span>
            <ArrowRight size={15} className="flex-none" />
          </Link>
        )}
      </div>
    </div>,
    document.body,
  )
}
