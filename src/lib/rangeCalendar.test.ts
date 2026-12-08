import { describe, expect, it } from 'vitest'
import {
  compareMonth,
  inRange,
  monthCells,
  monthLabel,
  monthOf,
  monthsBetween,
  nextPick,
  rangeDays,
  shiftMonth,
} from './rangeCalendar'

describe('range calendar: month grids', () => {
  it('lays a month out in Sunday-first weeks, padded to whole weeks', () => {
    // 1 Nov 2026 is a Sunday; November has 30 days.
    const nov = monthCells({ y: 2026, m: 10 })
    expect(nov[0]).toBe('2026-11-01')
    expect(nov.filter(Boolean)).toHaveLength(30)
    expect(nov.length % 7).toBe(0)
    // 1 Dec 2026 is a Tuesday: two blanks first.
    const dec = monthCells({ y: 2026, m: 11 })
    expect(dec.slice(0, 3)).toEqual([null, null, '2026-12-01'])
  })

  it('steps across years both ways', () => {
    expect(shiftMonth({ y: 2026, m: 11 }, 1)).toEqual({ y: 2027, m: 0 })
    expect(shiftMonth({ y: 2026, m: 0 }, -1)).toEqual({ y: 2025, m: 11 })
    expect(compareMonth({ y: 2026, m: 0 }, { y: 2025, m: 11 })).toBeGreaterThan(0)
    expect(monthLabel(monthOf('2026-11-20'))).toBe('November 2026')
    expect(monthsBetween({ y: 2026, m: 10 }, { y: 2027, m: 1 })).toHaveLength(4)
  })
})

describe('range calendar: picking', () => {
  it('first click marks the start, second finishes the range in either order', () => {
    const a = nextPick(null, '2026-11-20')
    expect(a).toEqual({ pending: '2026-11-20', range: null })
    expect(nextPick(a.pending, '2026-11-03')).toEqual({
      pending: null,
      range: { from: '2026-11-03', to: '2026-11-20' },
    })
    // The same day twice = that one day.
    expect(nextPick('2026-11-05', '2026-11-05').range).toEqual({ from: '2026-11-05', to: '2026-11-05' })
  })

  it('counts days inclusively and tests membership on string order', () => {
    expect(rangeDays('2026-11-01', '2026-11-30')).toBe(30)
    expect(rangeDays('2026-11-05', '2026-11-05')).toBe(1)
    expect(rangeDays('', '2026-11-05')).toBe(0)
    expect(inRange('2026-11-05', '2026-11-01', '2026-11-30')).toBe(true)
    expect(inRange('2026-12-01', '2026-11-01', '2026-11-30')).toBe(false)
    expect(inRange('2026-12-01', '', '')).toBe(false)
  })
})
