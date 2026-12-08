/**
 * The month grids behind `components/ui/filters/DateRangeCalendar` — a range
 * picker you click on (first day, then last day) instead of typing two dates.
 *
 * Every day is a 'YYYY-MM-DD' string on the UTC calendar, like `lib/dateRange`
 * and the rows the filter pages narrow: ISO strings compare correctly as
 * plain strings, so a range test is `from <= day && day <= to`. Pure — no React.
 */
import type { DateRange } from './dateRange'

/** A calendar month: `m` is 0-based, like `Date.UTC`. */
export interface MonthKey {
  y: number
  m: number
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

function iso(y: number, m: number, d: number): string {
  return new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10)
}

/** The month a 'YYYY-MM-DD' day falls in. */
export function monthOf(day: string): MonthKey {
  return { y: Number(day.slice(0, 4)), m: Number(day.slice(5, 7)) - 1 }
}

/** `k` moved by `n` months (negative = back). */
export function shiftMonth(k: MonthKey, n: number): MonthKey {
  const total = k.y * 12 + k.m + n
  return { y: Math.floor(total / 12), m: ((total % 12) + 12) % 12 }
}

/** < 0 when `a` is the earlier month, 0 when they are the same month. */
export function compareMonth(a: MonthKey, b: MonthKey): number {
  return a.y * 12 + a.m - (b.y * 12 + b.m)
}

/** "November 2026". */
export function monthLabel(k: MonthKey): string {
  return `${MONTHS[k.m]} ${k.y}`
}

/** "Nov 2026". */
export function monthShort(k: MonthKey): string {
  return `${MONTHS[k.m].slice(0, 3)} ${k.y}`
}

/** A stable string for a month, for React keys and <select> values. */
export function monthId(k: MonthKey): string {
  return `${k.y}-${String(k.m + 1).padStart(2, '0')}`
}

/** The inverse of `monthId`. */
export function parseMonthId(id: string): MonthKey {
  return monthOf(`${id}-01`)
}

/**
 * One month as calendar cells, weeks starting on Sunday: `null` for the blank
 * cells before the 1st and after the last day, padded to whole weeks.
 */
export function monthCells(k: MonthKey): (string | null)[] {
  const first = new Date(Date.UTC(k.y, k.m, 1)).getUTCDay()
  const days = new Date(Date.UTC(k.y, k.m + 1, 0)).getUTCDate()
  const cells: (string | null)[] = []
  for (let i = 0; i < first; i++) cells.push(null)
  for (let d = 1; d <= days; d++) cells.push(iso(k.y, k.m, d))
  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}

/** Every month from `from` to `to`, both included, oldest first. */
export function monthsBetween(from: MonthKey, to: MonthKey): MonthKey[] {
  const out: MonthKey[] = []
  for (let k = from; compareMonth(k, to) <= 0; k = shiftMonth(k, 1)) out.push(k)
  return out
}

/**
 * One click on a day. The first click only marks where the range starts
 * (`pending`); the second click finishes it, in either order, so clicking an
 * earlier day second still makes a forward range. Clicking the same day twice
 * picks that one day.
 */
export function nextPick(
  pending: string | null,
  clicked: string,
): { pending: string | null; range: DateRange | null } {
  if (pending === null) return { pending: clicked, range: null }
  const [from, to] = pending <= clicked ? [pending, clicked] : [clicked, pending]
  return { pending: null, range: { from, to } }
}

/** True when `day` is inside the range (either end open = unbounded there). */
export function inRange(day: string, from: string, to: string): boolean {
  if (!from && !to) return false
  return (!from || day >= from) && (!to || day <= to)
}

/** Days in a closed range, both ends included ("1 Nov – 30 Nov" = 30). */
export function rangeDays(from: string, to: string): number {
  if (!from || !to || to < from) return 0
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1
}
