/**
 * Date presets for the admin filter bar (`components/ui/filters/DateRangeFilter`).
 *
 * Every date is a 'YYYY-MM-DD' string on the READER's local calendar — the day
 * the admin looking at the screen calls "today" — unless the page asks for UTC
 * days (`RangeOptions.utc`), and '' means open-ended.
 * Only the PRESET is worth keeping in a URL: "Last 7 days" shared tomorrow
 * should still mean the last 7 days, so a page stores the preset and derives
 * the window with `rangeFor` when it asks the API. `from` / `to` are stored
 * only for 'custom'. Pure — no React.
 */
import { localIsoDate } from './capture'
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

export interface RangeOptions {
  /**
   * Count days on the UTC calendar instead of the reader's — for a page whose
   * trades are filed under UTC days (the P&L calendars), so "Today" and the
   * calendar cell it points at are the same day wherever the reader sits.
   */
  utc?: boolean
}

/** Year / month (0-based) / day of `now`, and the ISO date of any such triple
 *  (overflowing days and months roll over, as in `new Date(y, m, d)`). */
interface Calendar {
  parts: (now: Date) => [number, number, number]
  iso: (y: number, m: number, d: number) => string
}

const LOCAL: Calendar = {
  parts: (now) => [now.getFullYear(), now.getMonth(), now.getDate()],
  iso: (y, m, d) => localIsoDate(new Date(y, m, d)),
}

const UTC: Calendar = {
  parts: (now) => [now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()],
  iso: (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10),
}

/**
 * The window a preset covers, both ends inclusive. "Last 24 h" spans
 * yesterday and today because the API filters whole days.
 */
export function rangeFor(
  preset: DatePreset,
  custom: DateRange,
  now: Date = new Date(),
  opts: RangeOptions = {},
): DateRange {
  const cal = opts.utc ? UTC : LOCAL
  const [y, m, d] = cal.parts(now)
  const today = cal.iso(y, m, d)
  const daysAgo = (days: number) => cal.iso(y, m, d - days)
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
      return { from: cal.iso(y, m, 1), to: today }
    case 'last_month':
      return { from: cal.iso(y, m - 1, 1), to: cal.iso(y, m, 0) }
    case 'custom':
      return { from: custom.from, to: custom.to }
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
  if (from && to) return from === to ? fmtMediumDate(from) : `${fmtMediumDate(from)} – ${fmtMediumDate(to)}`
  if (from) return `From ${fmtMediumDate(from)}`
  if (to) return `Until ${fmtMediumDate(to)}`
  return 'Custom dates'
}
