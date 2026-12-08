import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { FILTER_FIELD } from './FilterSelect'
import { useIsMobile } from '../../../hooks/useIsMobile'
import { fmtMediumDate, fmtSignedMoney } from '../../../lib/format'
import { utcToday, type DateRange } from '../../../lib/dateRange'
import {
  compareMonth,
  inRange,
  monthCells,
  monthId,
  monthLabel,
  monthOf,
  monthShort,
  monthsBetween,
  nextPick,
  parseMonthId,
  shiftMonth,
  type MonthKey,
} from '../../../lib/rangeCalendar'

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

const NAV_BTN =
  'grid h-8 w-8 flex-none place-items-center rounded-btn border border-border bg-surface text-muted transition-colors enabled:cursor-pointer enabled:hover:border-accent-line enabled:hover:bg-accent-soft enabled:hover:text-accent disabled:cursor-not-allowed disabled:opacity-40'

const DAY_BASE =
  'relative flex h-9 w-full flex-col items-center justify-center gap-[3px] text-[12px] font-semibold tabular-nums leading-none transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-accent max-[480px]:h-8'

interface DateRangeCalendarProps {
  /** The range on screen, 'YYYY-MM-DD' (UTC days); '' = open at that end. */
  from: string
  to: string
  /** A finished pick: both ends set, `from <= to`. */
  onPick: (range: DateRange) => void
  /** Optional result per day (e.g. P&L after fees): a green / red dot under the date. */
  marks?: Record<string, number>
  /** Days before / after these cannot be picked (default: no lower bound, today UTC). */
  min?: string
  max?: string
}

/**
 * A range picker you CLICK: the first day you click starts the range, the
 * second finishes it (either order; the same day twice = that one day). Two
 * months side by side from 720px up, one on a phone; arrows and a month list
 * move the view. Days with a mark carry a dot — green for a profit, red for a
 * loss — so the days worth checking are visible before you pick.
 *
 * UTC days throughout (`lib/rangeCalendar`), like the rows it narrows; label
 * the surrounding group "(UTC)".
 */
export default function DateRangeCalendar({
  from,
  to,
  onPick,
  marks,
  min = '',
  max = utcToday(),
}: DateRangeCalendarProps) {
  const phone = useIsMobile(720)
  const shown = phone ? 1 : 2
  const maxMonth = monthOf(max)
  const minMonth = min ? monthOf(min) : shiftMonth(maxMonth, -11)

  // The view ends on the month the range ends in; with no end ("All time"),
  // on the newest month that has a mark, else the newest month.
  const latestMark = marks ? Object.keys(marks).sort().pop() : undefined
  const anchorFor = (end: string): MonthKey => {
    const last = end ? monthOf(end) : latestMark && latestMark <= max ? monthOf(latestMark) : maxMonth
    const first = shiftMonth(last, -(shown - 1))
    return compareMonth(first, minMonth) < 0 && compareMonth(minMonth, last) <= 0 ? minMonth : first
  }
  const [view, setView] = useState<MonthKey>(() => anchorFor(to))
  const [pending, setPending] = useState<string | null>(null)
  const [hover, setHover] = useState<string | null>(null)

  // A range set from OUTSIDE (a preset, Clear all) moves the view to it and
  // drops a half-made pick. Adjusted during render — React's pattern for
  // state that follows a prop — so there is no flash of the old month.
  const rangeKey = `${from}|${to}|${shown}`
  const [seen, setSeen] = useState(rangeKey)
  if (seen !== rangeKey) {
    setSeen(rangeKey)
    setPending(null)
    const months = [view, shiftMonth(view, shown - 1)]
    const endVisible = to && compareMonth(monthOf(to), months[0]) >= 0 && compareMonth(monthOf(to), months[1]) <= 0
    if (!endVisible) setView(anchorFor(to))
  }

  const lastShown = shiftMonth(view, shown - 1)
  const canBack = compareMonth(view, minMonth) > 0
  const canForward = compareMonth(lastShown, maxMonth) < 0

  // While the second click is pending, the hovered day previews the range.
  const [lo, hi] = pending
    ? hover && hover < pending
      ? [hover, pending]
      : [pending, hover ?? pending]
    : [from, to]

  const click = (day: string) => {
    const next = nextPick(pending, day)
    setPending(next.pending)
    if (next.range) onPick(next.range)
  }

  const options = monthsBetween(minMonth, maxMonth).reverse()

  return (
    <div className="flex w-full min-w-0 max-w-[820px] flex-col gap-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={NAV_BTN}
          aria-label="Previous month"
          disabled={!canBack}
          onClick={() => setView((v) => shiftMonth(v, -1))}
        >
          <ChevronLeft size={16} />
        </button>
        <label className="flex min-w-0 flex-1 items-center justify-center">
          <span className="sr-only">Jump to month</span>
          <select
            value={monthId(lastShown)}
            onChange={(e) => setView(shiftMonth(parseMonthId(e.target.value), -(shown - 1)))}
            className={`${FILTER_FIELD} w-[240px] cursor-pointer text-center`}
          >
            {options.map((k) => (
              <option key={monthId(k)} value={monthId(k)}>
                {shown === 2 ? `${monthShort(shiftMonth(k, -1))} – ${monthShort(k)}` : monthLabel(k)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={NAV_BTN}
          aria-label="Next month"
          disabled={!canForward}
          onClick={() => setView((v) => shiftMonth(v, 1))}
        >
          <ChevronRight size={16} />
        </button>
      </div>

      <div
        key={monthId(view)}
        className="grid grid-cols-1 gap-5 animate-[fadeup_0.25s_ease-out] min-[720px]:grid-cols-2"
        onMouseLeave={() => setHover(null)}
      >
        {Array.from({ length: shown }, (_, i) => shiftMonth(view, i)).map((k) => (
          <div key={monthId(k)} className="min-w-0">
            <p className="mb-2 text-center font-display text-[13px] font-extrabold">{monthLabel(k)}</p>
            <div className="grid grid-cols-7 gap-y-1">
              {WEEKDAYS.map((w) => (
                <span key={w} className="pb-1 text-center font-mono text-[10px] font-semibold uppercase text-faint">
                  {w}
                </span>
              ))}
              {monthCells(k).map((day, i) => {
                if (!day) return <span key={`b${i}`} />
                const disabled = (min !== '' && day < min) || day > max
                const edge = day === lo || day === hi
                const within = inRange(day, lo, hi)
                const mark = marks?.[day]
                const dot =
                  mark === undefined ? null : mark > 0 ? 'bg-green' : mark < 0 ? 'bg-red' : 'bg-muted'
                const shape = edge
                  ? lo === hi
                    ? 'rounded-btn'
                    : day === lo
                      ? 'rounded-l-btn'
                      : 'rounded-r-btn'
                  : ''
                const tone = edge
                  ? 'bg-accent text-on-accent'
                  : within
                    ? 'bg-accent-soft text-text'
                    : disabled
                      ? 'text-faint opacity-40'
                      : 'text-text hover:bg-surface2 rounded-btn'
                const label = `${fmtMediumDate(day)}${
                  mark !== undefined ? ` · ${fmtSignedMoney(mark)} after fees` : ''
                }`
                return (
                  <button
                    key={day}
                    type="button"
                    disabled={disabled}
                    aria-pressed={edge || within}
                    aria-label={label}
                    title={label}
                    onClick={() => click(day)}
                    onMouseEnter={() => setHover(day)}
                    onFocus={() => setHover(day)}
                    className={`${DAY_BASE} ${shape} ${tone} ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'} ${
                      pending === day ? 'ring-2 ring-accent ring-inset' : ''
                    }`}
                  >
                    {Number(day.slice(8))}
                    <span
                      aria-hidden="true"
                      className={`h-[5px] w-[5px] rounded-full ${dot ?? 'bg-transparent'} ${
                        edge && dot ? 'ring-1 ring-on-accent/60' : ''
                      }`}
                    />
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      <p className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-muted" aria-live="polite">
        {pending ? (
          <span className="font-semibold text-accent">
            Started on {fmtMediumDate(pending)}. Now click the last day (or the same day again for one day).
          </span>
        ) : (
          <span>Click the first day, then the last day.</span>
        )}
        {marks && (
          <span className="inline-flex items-center gap-3 text-faint">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-[6px] w-[6px] rounded-full bg-green" /> profit day
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-[6px] w-[6px] rounded-full bg-red" /> loss day
            </span>
          </span>
        )}
      </p>
    </div>
  )
}
