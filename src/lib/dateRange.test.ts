import { describe, expect, it } from 'vitest'
import { rangeFor, utcToday } from './dateRange'

const NONE = { from: '', to: '' }

describe('rangeFor — UTC days on every admin date filter', () => {
  // 07:00 in Manila on 1 Dec is still 30 Nov in UTC: every page's rows (trades,
  // signals, visits, activity) are filed under the UTC day, so "Today" and
  // "This month" must ask for 30 Nov / November, not the reader's 1 Dec.
  const manilaMorning = new Date('2026-11-30T23:00:00Z')

  it('asks for the UTC day, not the reader’s', () => {
    expect(rangeFor('today', NONE, manilaMorning)).toEqual({ from: '2026-11-30', to: '2026-11-30' })
    expect(rangeFor('24h', NONE, manilaMorning)).toEqual({ from: '2026-11-29', to: '2026-11-30' })
    expect(rangeFor('month', NONE, manilaMorning)).toEqual({ from: '2026-11-01', to: '2026-11-30' })
    expect(rangeFor('last_month', NONE, manilaMorning)).toEqual({ from: '2026-10-01', to: '2026-10-31' })
    expect(utcToday(manilaMorning)).toBe('2026-11-30')
  })

  it('keeps a custom window and opens "All time"', () => {
    expect(rangeFor('custom', { from: '2026-11-03', to: '2026-11-09' }, manilaMorning)).toEqual({
      from: '2026-11-03',
      to: '2026-11-09',
    })
    expect(rangeFor('all', { from: '2026-11-03', to: '2026-11-09' }, manilaMorning)).toEqual(NONE)
  })
})
