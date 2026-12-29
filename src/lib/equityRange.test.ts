import { describe, expect, it } from 'vitest'
import { equityInRange } from './equityRange'

const NOW = new Date('2026-12-29T09:00:00Z')
/** One point per UTC day, `n` days ago down to today: equity 1000 + index. */
const daily = (n: number) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const date = new Date(NOW.getTime() - (n - i) * 86_400_000).toISOString().slice(0, 10)
    return { date, equity: 1000 + i }
  })

describe('the equity card’s range tabs', () => {
  it('counts 7 days for 1W, today included, like "Weekly P&L" (it counted 8)', () => {
    const { points } = equityInRange(daily(40), '1W', NOW)
    // The baseline is the close of the day before the window: 22 Dec.
    expect(points[0].date).toBe('2026-12-22')
    expect(points.slice(1).map((p) => p.date)).toEqual([
      '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29',
    ])
  })

  it('counts 30 days for 1M and 90 for 3M, today included', () => {
    expect(equityInRange(daily(200), '1M', NOW).points).toHaveLength(1 + 30)
    expect(equityInRange(daily(200), '3M', NOW).points).toHaveLength(1 + 90)
  })

  it('starts YTD on 1 January UTC, whatever the reader’s clock says', () => {
    // 07:00 in Manila on 5 January is still 4 January in UTC.
    const now = new Date('2027-01-04T23:00:00Z')
    const curve = ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-04'].map((date) => ({ date, equity: 1 }))
    const { points } = equityInRange(curve, 'YTD', now)
    expect(points.map((p) => p.date)).toEqual(['2026-12-31', '2027-01-01', '2027-01-04'])
  })

  it('keeps every point on All', () => {
    const curve = daily(40)
    expect(equityInRange(curve, 'All', NOW)).toEqual({ points: curve, fromOpening: true })
  })

  it('measures from the opening level only when no earlier point is the baseline', () => {
    // The first trade ever is the baseline here: its own profit was made before
    // the week, so "since 1W" must start at its close, not at the opening level.
    const first = [{ date: '2026-12-09', equity: 1011 }, { date: '2026-12-27', equity: 1016 }]
    expect(equityInRange(first, '1W', NOW)).toEqual({ points: first, fromOpening: false })
    // Every trade is inside the window: the opening level is the start.
    expect(equityInRange(first.slice(1), '1W', NOW).fromOpening).toBe(true)
  })

  it('has nothing to draw for an empty curve', () => {
    expect(equityInRange([], '1W', NOW)).toEqual({ points: [], fromOpening: true })
  })
})
