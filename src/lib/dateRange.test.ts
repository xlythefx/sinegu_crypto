import { describe, expect, it } from 'vitest'
import { dateRangeLabel, datesReversed, isFinishedDate, orderedDates, rangeFor, utcToday } from './dateRange'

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

describe('isFinishedDate — what the date boxes report while someone types', () => {
  it('waits for the whole year', () => {
    expect(['', '0002-12-26', '0020-12-26', '0202-12-26'].filter(isFinishedDate)).toEqual([])
    expect(isFinishedDate('2026-12-26')).toBe(true)
  })
})

describe('orderedDates — From later than To (2026-12-29)', () => {
  it('means the days between the two, whichever box each is in', () => {
    expect(orderedDates('2026-12-15', '2026-12-10')).toEqual({ from: '2026-12-10', to: '2026-12-15' })
    expect(orderedDates('2026-12-10', '2026-12-15')).toEqual({ from: '2026-12-10', to: '2026-12-15' })
    expect(rangeFor('custom', { from: '2026-12-15', to: '2026-12-10' })).toEqual({
      from: '2026-12-10',
      to: '2026-12-15',
    })
    expect(dateRangeLabel('custom', '2026-12-15', '2026-12-10')).toBe(dateRangeLabel('custom', '2026-12-10', '2026-12-15'))
  })

  it('says so only when both dates are in and the wrong way round', () => {
    expect(datesReversed('2026-12-15', '2026-12-10')).toBe(true)
    expect(datesReversed('2026-12-10', '2026-12-10')).toBe(false)
    expect(datesReversed('2026-12-15', '')).toBe(false)
    expect(datesReversed('', '2026-12-10')).toBe(false)
  })

  it('leaves an open end open', () => {
    expect(orderedDates('2026-12-15', '')).toEqual({ from: '2026-12-15', to: '' })
    expect(orderedDates('', '2026-12-10')).toEqual({ from: '', to: '2026-12-10' })
  })

  // Chrome hands over 0002-, 0020- and 0202- while "2026" is being typed.
  it('waits for a year typed digit by digit', () => {
    for (const half of ['0002-12-10', '0020-12-10', '0202-12-10']) {
      expect(orderedDates('2026-12-05', half)).toEqual({ from: '2026-12-05', to: '' })
      expect(datesReversed('2026-12-05', half)).toBe(false)
    }
  })
})
