import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react'
import { useApiData } from '../../hooks/useApiData'
import { useCalendarView } from '../../hooks/useCalendarView'
import { calendarWeeks, summarisePeriod } from '../../lib/calendarPeriods'
import { useCalendarUnit } from '../../hooks/useCalendarUnit'
import { getAdminDailyPnl } from '../../services/admin'
import { displaySymbol } from '../../lib/chart'
import { fmtMediumDate, fmtMoney, fmtSignedMoney, fmtSignedPct } from '../../lib/format'
import { STRONG_TINT, cellFigures, cellTints, currentUtcMonth, tintBackground } from '../../lib/pnlCalendar'
import type { DailyPnlDay, DailyPnlMap } from '../../types/admin'
import FeeLine from '../positions/FeeLine'
import CalendarUnitSwitch from '../ui/CalendarUnitSwitch'
import CalendarPeriods, { CALENDAR_HINT, CalendarMonthTotal, CalendarViewSwitch } from '../ui/CalendarPeriods'
import PnlBreakdown from '../ui/PnlBreakdown'
import { useFeeBasis } from '../../context/FeeBasisContext'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** Base calendar cell (no background — set per-cell to keep blanks transparent).
 *  Below 480px the padding shrinks to 4px: a 360px phone's cell is ~35px wide. */
const cellBase =
  'relative flex flex-col justify-between items-start min-h-[82px] py-3 px-[13px] rounded-row border-0 text-left transition-[transform,box-shadow] duration-150 max-[700px]:min-h-[60px] max-[700px]:py-[9px] max-[700px]:px-2.5 max-[700px]:rounded-field max-[480px]:min-h-[50px] max-[480px]:py-1.5 max-[480px]:px-1'

/** Green / red on a light tint; the theme's text colour on a strong one, where
 *  green-on-green (and red-on-red) could not be read. */
const toneText = (n: number, strong: boolean) =>
  n === 0 ? 'text-faint' : strong ? 'text-text' : n > 0 ? 'text-green' : 'text-red'

const navBtn =
  'inline-flex items-center gap-1 h-8 px-3 rounded-btn border border-accent-soft bg-surface text-accent text-[12px] font-semibold cursor-pointer hover:enabled:bg-accent-soft disabled:opacity-45 disabled:cursor-not-allowed'

interface Cell {
  day: number | null
  iso: string
  data: DailyPnlDay | null
}

function isoKey(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function buildCells(
  year: number,
  month: number,
  days: Record<string, DailyPnlDay>,
): Cell[] {
  const first = new Date(year, month, 1).getDay()
  const count = new Date(year, month + 1, 0).getDate()
  const cells: Cell[] = []
  for (let i = 0; i < first; i++) cells.push({ day: null, iso: '', data: null })
  for (let d = 1; d <= count; d++) {
    const iso = isoKey(year, month, d)
    cells.push({ day: d, iso, data: days[iso] ?? null })
  }
  while (cells.length % 7 !== 0) cells.push({ day: null, iso: '', data: null })
  return cells
}

interface AdminPnlCalendarProps {
  /**
   * Data source override (defaults to the master GET /admin/daily-pnl).
   * MUST be referentially stable (module fn or `useCallback`) — an inline
   * arrow here would make the calendar refetch in a loop.
   */
  fetchDays?: () => Promise<DailyPnlMap>
  /** Replaces the default "n green / n red days" subtitle line. The "click a
   *  day" hint is added after it, in the daily view only. */
  subtitle?: string
  /** AOS reveal delay in ms (matches the admin-dashboard stagger by default). */
  aosDelay?: number
}

/**
 * Full-width admin Daily P&L calendar. Cells are tinted red→green by the sign
 * and magnitude of that day's realized P&L; clicking a day opens a panel with
 * every trade closed on it (asset, side, and P&L). The $ / % switch picks
 * which figure leads each cell and what the tint measures (shared with the
 * trader's calendar, see useCalendarUnit).
 */
export default function AdminPnlCalendar({
  fetchDays = getAdminDailyPnl,
  subtitle,
  aosDelay = 250,
}: AdminPnlCalendarProps = {}) {
  const { data: days } = useApiData(fetchDays, [fetchDays])
  const now = useMemo(() => currentUtcMonth(), [])
  const [view, setView] = useState(now)
  const [selected, setSelected] = useState<string | null>(null)
  const { showPct, setShowPct, pctDp } = useCalendarUnit()
  const [period, setPeriod] = useCalendarView()

  const daysMap = days ?? {}

  const cells = useMemo(
    () => buildCells(view.getFullYear(), view.getMonth(), daysMap),
    [view, daysMap]
  )

  const monthLabel = view.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  })
  const canGoNext =
    view.getFullYear() < now.getFullYear() ||
    (view.getFullYear() === now.getFullYear() &&
      view.getMonth() < now.getMonth())

  // The "Profit shown" switch, like the trader's calendar (2026-12-01): a
  // cell is what landed that day (after fees) by default, or the strategy's
  // result before them — $ and % alike.
  const { afterFees, label: basisLabel } = useFeeBasis()
  const total = (d: DailyPnlDay | null | undefined) => (afterFees ? d?.total : d?.total_gross) ?? 0
  const pctOf = (d: DailyPnlDay | null | undefined) => (afterFees ? d?.pct : d?.pct_gross) ?? null

  // Scale color intensity by the biggest move in the visible month
  const tints = cellTints(
    cells.map((c) => (c.data ? { total: total(c.data), pct: pctOf(c.data) } : null)),
    showPct,
  )
  const monthTotal = useMemo(() => summarisePeriod(cells, afterFees), [cells, afterFees])
  const weeks = useMemo(() => calendarWeeks(cells, afterFees), [cells, afterFees])
  const winDays = cells.filter((c) => total(c.data) > 0).length
  const lossDays = cells.filter((c) => total(c.data) < 0).length

  const selectedDay = selected ? daysMap[selected] : null

  const changeMonth = (delta: number) => {
    setSelected(null)
    setView((v) => new Date(v.getFullYear(), v.getMonth() + delta, 1))
  }

  // Close the day-detail modal on Escape.
  useEffect(() => {
    if (!selected) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected])

  return (
    <section
      className="rounded-card border border-border bg-surface p-card"
      data-aos="fade-up"
      data-aos-delay={aosDelay}
    >
      <div className="flex items-center justify-between gap-3 flex-wrap mb-[14px]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-7 h-7 rounded-[9px] bg-accent-soft border border-accent-line grid place-items-center text-accent flex-none">
            <CalendarIcon size={16} />
          </span>
          <div className="min-w-0">
            <div className="font-display text-[15px] font-extrabold">
              Daily P&L Calendar
            </div>
            <div className="text-[12px] text-muted mt-px">
              {subtitle ?? `${winDays} green / ${lossDays} red days`}
              {CALENDAR_HINT[period]}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <CalendarViewSwitch view={period} onChange={setPeriod} />
          <CalendarUnitSwitch showPct={showPct} onChange={setShowPct} />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2.5 mb-3">
        {/* Arrows only on a phone, so the month keeps one line between them. */}
        <button
          type="button"
          className={navBtn}
          onClick={() => changeMonth(-1)}
          aria-label="Previous month"
        >
          <ChevronLeft size={14} />
          <span className="max-[480px]:hidden">Previous</span>
        </button>
        <span className="text-[13px] font-extrabold whitespace-nowrap">{monthLabel}</span>
        <button
          type="button"
          className={navBtn}
          disabled={!canGoNext}
          onClick={() => canGoNext && changeMonth(1)}
          aria-label="Next month"
        >
          <span className="max-[480px]:hidden">Next</span>
          <ChevronRight size={14} />
        </button>
      </div>

      {period !== 'daily' && (
        <div key={`${period}-${monthLabel}`} className="animate-[fadeup_0.35s_ease-out]">
          <CalendarPeriods
            view={period}
            monthLabel={monthLabel}
            cells={cells}
            afterFees={afterFees}
            weeks={weeks}
            month={monthTotal}
            showPct={showPct}
            ready={days !== null}
          />
        </div>
      )}

      {period === 'daily' && (
        <>
          <CalendarMonthTotal label={monthLabel} month={monthTotal} />
          <div className="grid grid-cols-7 gap-2 mb-2 max-[480px]:gap-1">
            {WEEKDAYS.map((d) => (
              <span
                key={d}
                className="text-center font-mono text-[10px] font-semibold uppercase tracking-[0.5px] text-faint"
              >
                {d}
              </span>
            ))}
          </div>

          <div
            key={monthLabel}
            className="grid grid-cols-7 gap-[9px] animate-[fadeup_0.35s_ease-out] max-[480px]:gap-1"
          >
            {cells.map((c, i) => {
              if (c.day === null)
                return (
                  <div key={`blank-${i}`} className={`${cellBase} bg-transparent`} />
                )

              const pnl = total(c.data)
              const strong = tints[i] >= STRONG_TINT
              const { lead, second } = cellFigures(pnl, pctOf(c.data), showPct, pctDp)
              const active =
                c.iso === selected ? ' outline outline-2 outline-accent outline-offset-1' : ''
              const clickable = c.data
                ? ' cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(0,0,0,0.22)]'
                : ''

              return (
                <button
                  type="button"
                  key={`day-${c.iso}`}
                  className={`${cellBase} bg-surface2${active}${clickable}`}
                  style={{ background: tintBackground(pnl, tints[i]) }}
                  onClick={() => c.data && setSelected(c.iso === selected ? null : c.iso)}
                  disabled={!c.data}
                >
                  <span
                    className={`text-[11px] font-bold max-[480px]:text-[10px] ${strong ? 'text-text opacity-70' : 'text-faint'}`}
                  >
                    {c.day}
                  </span>
                  {/* The basis the switch picks; hovering shows both. hoverOnly:
                      the tap opens the day, whose header repeats this. */}
                  <PnlBreakdown
                    hoverOnly
                    gross={c.data?.total_gross ?? 0}
                    net={c.data?.total ?? 0}
                    heading={c.iso ? fmtMediumDate(c.iso) : undefined}
                    note={c.data && c.data.fees === 0 ? 'No exchange fee on record for this day.' : undefined}
                  >
                    <span className="flex flex-col items-start max-w-full">
                      <span
                        className={`font-mono text-[12px] leading-tight max-w-full overflow-hidden text-ellipsis max-[480px]:text-[9.5px] max-[480px]:overflow-visible ${
                          pnl !== 0 ? 'font-extrabold' : 'font-semibold'
                        } ${toneText(pnl, strong)}`}
                      >
                        {lead}
                      </span>
                      {/* The day's % (the API's: each trade on the balance it was sized on). */}
                      {second !== null && (
                        <span
                          className={`font-mono text-[10.5px] font-semibold leading-tight opacity-80 max-[700px]:text-[9px] max-[480px]:text-[8.5px] ${toneText(pnl, strong)}`}
                        >
                          {second}
                        </span>
                      )}
                    </span>
                  </PnlBreakdown>
                  {/* Smaller and tucked into the corner on a phone, where the full
                      badge sat on top of a two-digit day number. */}
                  {c.data && c.data.trades.length > 0 && (
                    <span className="absolute top-1.5 right-1.5 min-w-4 h-4 px-1 inline-flex items-center justify-center rounded-pill bg-surface border border-border font-mono text-[9.5px] font-bold text-muted max-[480px]:top-[3px] max-[480px]:right-[3px] max-[480px]:min-w-3 max-[480px]:h-3 max-[480px]:px-[3px] max-[480px]:text-[7.5px]">
                      {c.data.trades.length}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </>
      )}

      {selected &&
        selectedDay &&
        createPortal(
          <div
            className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label={`Trades on ${fmtMediumDate(selected)}`}
            onClick={() => setSelected(null)}
          >
            <div
              className="flex max-h-[85vh] w-full max-w-[540px] flex-col overflow-hidden rounded-card border border-border bg-surface shadow-[0_30px_80px_rgba(0,0,0,0.45)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b border-hair py-4 px-5">
                <div>
                  <div className="font-display text-[16px] font-extrabold">
                    {fmtMediumDate(selected)}
                  </div>
                  <div className="text-[12.5px] text-muted mt-0.5">
                    {selectedDay.trades.length} trade
                    {selectedDay.trades.length === 1 ? '' : 's'} ·{' '}
                    {selectedDay.wins}W / {selectedDay.losses}L ·{' '}
                    {basisLabel}{' '}
                    <span
                      className={`font-mono ${total(selectedDay) < 0 ? 'text-red' : 'text-green'}`}
                    >
                      {fmtSignedMoney(total(selectedDay))}
                      {pctOf(selectedDay) !== null && ` (${fmtSignedPct(pctOf(selectedDay) as number, 2)})`}
                    </span>
                  </div>
                  {selectedDay.start_balance !== null && selectedDay.start_balance > 0 && (
                    <div className="text-[11.5px] text-faint mt-0.5 font-mono">
                      of {fmtMoney(selectedDay.start_balance)} balance at the start of the day
                    </div>
                  )}
                  {selectedDay.fees !== 0 && (
                    <div className="text-[11.5px] text-faint mt-0.5 font-mono">
                      {afterFees ? 'before fees' : 'after fees'}{' '}
                      <span className={(afterFees ? selectedDay.total_gross : selectedDay.total) < 0 ? 'text-red' : 'text-green'}>
                        {fmtSignedMoney(afterFees ? selectedDay.total_gross : selectedDay.total)}
                      </span>
                      {' · '}exchange fees {fmtSignedMoney(-selectedDay.fees)}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="inline-flex items-center justify-center w-[30px] h-[30px] rounded-btn border border-border bg-surface text-muted cursor-pointer shrink-0 hover:text-text hover:border-accent"
                  onClick={() => setSelected(null)}
                  aria-label="Close"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="flex flex-col gap-2 overflow-y-auto p-4">
                {selectedDay.trades.map((t, i) => {
                  const short = t.position_side === 'SHORT'
                  return (
                    <div
                      className="flex items-center justify-between gap-3 py-2.5 px-3 border border-hair rounded-field bg-surface"
                      key={`${t.symbol}-${i}`}
                    >
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-bold text-[13.5px]">
                          {displaySymbol(t.symbol)}
                        </span>
                        <span
                          className={`font-mono text-[10px] font-semibold tracking-[0.06em] py-0.5 px-2 rounded-pill border ${
                            short
                              ? 'text-red border-[rgba(255,90,90,0.35)] bg-[rgba(255,90,90,0.08)]'
                              : 'text-green border-[rgba(47,214,122,0.35)] bg-[rgba(47,214,122,0.08)]'
                          }`}
                        >
                          {t.position_side}
                        </span>
                        {t.strategy && (
                          <span className="text-[11.5px] text-faint">
                            {t.strategy}
                          </span>
                        )}
                        {/* Only a calendar pooling several users names owners. */}
                        {t.name && (
                          <span className="text-[11.5px] font-semibold text-muted">
                            {t.name}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-[3px] shrink-0">
                        <span
                          className={`font-mono text-[13.5px] font-extrabold ${t.realized_pnl < 0 ? 'text-red' : 'text-green'}`}
                        >
                          {fmtSignedMoney(t.realized_pnl)}
                        </span>
                        <FeeLine fee={t.exchange_fee} source={t.fee_source} align="end" />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </section>
  )
}
