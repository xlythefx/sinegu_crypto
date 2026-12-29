/**
 * Date presets for the admin filter bar (`components/ui/filters/DateRangeFilter`).
 *
 * Every date is a 'YYYY-MM-DD' string on the UTC calendar, and '' means
 * open-ended. UTC because every page that filters by date files its rows under
 * UTC days (the API's days: trades, signals, visits, activity, the P&L
 * calendars), so "Today" is the same day as the rows and the calendar cell,
 * wherever the reader sits. Until 2026-12-07 the presets used the READER's
 * calendar, so from Manila before 08:00 "Today" asked for tomorrow's UTC day.
 * Only the PRESET is worth keeping in a URL: "Last 7 days" shared tomorrow
 * should still mean the last 7 days, so a page stores the preset and derives
 * the window with `rangeFor` when it asks the API. `from` / `to` are stored
 * only for 'custom'. Pure — no React.
 */
import { fmtMediumDate } from './format'

export type DatePreset = 'all' | 'today' | '24h' | '7d' | '30d' | 'month' | 'last_month' | 'custom'

export interface DateRange {
  /** 'YYYY-MM-DD', or '' for no lower bound. */
  from: string
  /** 'YYYY-MM-DD', or '' for no upper bound. */
  to: string
}

export const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: 'all', label: 'All time' },
  { value: 'today', label: 'Today' },
  { value: '24h', label: 'Last 24 h' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'custom', label: 'Custom' },
]

/**
 * The list with calendar months added ("This month", "Last month") — for
 * pages that read results per month (the strategy page). Pass it to
 * `DateRangeFilter`'s `presets`; the default list above is unchanged.
 */
export const MONTH_DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: 'all', label: 'All time' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'month', label: 'This month' },
  { value: 'last_month', label: 'Last month' },
  { value: 'custom', label: 'Custom' },
]

/** Every preset value — handy as `useUrlFilters`' `allowed` list. */
export const DATE_PRESET_VALUES: readonly DatePreset[] = DATE_PRESETS.map((p) => p.value)

export function isDatePreset(value: string): value is DatePreset {
  return (DATE_PRESET_VALUES as readonly string[]).includes(value)
}

/** The UTC date of a year / month (0-based) / day triple; overflowing days
 *  and months roll over, as in `Date.UTC`. */
function utcIso(y: number, m: number, d: number): string {
  return new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10)
}

/** Today's UTC date, 'YYYY-MM-DD' — the upper end of an open-ended window. */
export function utcToday(now: Date = new Date()): string {
  return utcIso(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
}

/** A date somebody finished typing: a year typed digit by digit reads 0002,
 *  0020, 0202 on its way to 2026, and none of those is a date to filter by. */
export function isFinishedDate(v: string): boolean {
  return /^[2-9]\d{3}-\d{2}-\d{2}$/.test(v)
}
const typedDate = (v: string) => (isFinishedDate(v) ? v : '')

/** Both boxes hold a date and From is the later one. */
export function datesReversed(from: string, to: string): boolean {
  return typedDate(from) !== '' && typedDate(to) !== '' && from > to
}

/**
 * The days a From / To pair means, earliest first. From later than To used to
 * empty the page without a word (2026-12-29); the two dates now mean the days
 * between them, whichever box each is in. The boxes keep what was typed and
 * `ui/DateOrderNote` says what is shown.
 */
export function orderedDates(from: string, to: string): DateRange {
  if (datesReversed(from, to)) return { from: to, to: from }
  return { from: typedDate(from), to: typedDate(to) }
}

/**
 * The window a preset covers, in UTC days, both ends inclusive. "Last 24 h"
 * spans yesterday and today because the API filters whole days.
 */
export function rangeFor(preset: DatePreset, custom: DateRange, now: Date = new Date()): DateRange {
  const [y, m, d] = [now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()]
  const today = utcIso(y, m, d)
  const daysAgo = (days: number) => utcIso(y, m, d - days)
  switch (preset) {
    case 'today':
      return { from: today, to: today }
    case '24h':
      return { from: daysAgo(1), to: today }
    case '7d':
      return { from: daysAgo(6), to: today }
    case '30d':
      return { from: daysAgo(29), to: today }
    case 'month':
      return { from: utcIso(y, m, 1), to: today }
    case 'last_month':
      return { from: utcIso(y, m - 1, 1), to: utcIso(y, m, 0) }
    case 'custom':
      return orderedDates(custom.from, custom.to)
    case 'all':
    default:
      return { from: '', to: '' }
  }
}

/**
 * Plain-English name for the chosen window, for an active-filter chip:
 * "Last 7 days", "Oct 1, 2026 – Oct 14, 2026", "From Oct 1, 2026".
 */
export function dateRangeLabel(preset: DatePreset, from: string, to: string): string {
  if (preset !== 'custom') {
    return MONTH_DATE_PRESETS.concat(DATE_PRESETS).find((p) => p.value === preset)?.label ?? 'All time'
  }
  const days = orderedDates(from, to)
  from = days.from
  to = days.to
  if (from && to) return from === to ? fmtMediumDate(from) : `${fmtMediumDate(from)} – ${fmtMediumDate(to)}`
  if (from) return `From ${fmtMediumDate(from)}`
  if (to) return `Until ${fmtMediumDate(to)}`
  return 'Custom dates'
}
