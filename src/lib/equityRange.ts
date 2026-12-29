/**
 * Which days the dashboard's equity card shows for a range tab. Pure.
 *
 * Every window is whole UTC days ENDING TODAY, like every other figure on the
 * platform: "1W" is today and the six days before it, the same seven as
 * "Weekly P&L". It counted eight until 2026-12-29 (today minus 7, inclusive),
 * so the two could disagree on one screen.
 */
export type RangeKey = '1W' | '1M' | '3M' | 'YTD' | 'All'

const DAYS: Record<Exclude<RangeKey, 'All' | 'YTD'>, number> = { '1W': 7, '1M': 30, '3M': 90 }

/** The window's first UTC day (YYYY-MM-DD); null = no lower bound. */
function firstDay(range: RangeKey, now: Date): string | null {
  if (range === 'All') return null
  if (range === 'YTD') return `${now.getUTCFullYear()}-01-01`
  const start = new Date(now)
  start.setUTCDate(start.getUTCDate() - (DAYS[range] - 1))
  return start.toISOString().slice(0, 10)
}

export interface EquityWindow<T> {
  /** The window's points, led by the last one BEFORE it (its close is the baseline). */
  points: T[]
  /**
   * True when no earlier point leads: "since the start" is then measured from
   * the level the curve OPENED at, because the first point is already that
   * day's close. False = measure from the first point.
   */
  fromOpening: boolean
}

export function equityInRange<T extends { date: string }>(
  curve: T[],
  range: RangeKey,
  now: Date = new Date(),
): EquityWindow<T> {
  const first = firstDay(range, now)
  if (first === null) return { points: curve, fromOpening: true }
  const inside = curve.filter((p) => p.date.slice(0, 10) >= first)
  const baseline = curve.filter((p) => p.date.slice(0, 10) < first).at(-1)
  return baseline
    ? { points: [baseline, ...inside], fromOpening: false }
    : { points: inside, fromOpening: true }
}
