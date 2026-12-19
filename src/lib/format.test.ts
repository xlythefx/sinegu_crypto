import { describe, expect, it } from 'vitest'
import { fmtDateTime, fmtDateTimeUtc, fmtPrice, formatDateInput } from './format'

describe('fmtDateTimeUtc', () => {
  it('prints the UTC day and time, whatever zone the reader is in', () => {
    // 16:15 UTC on Oct 31 is already Nov 1 in Manila; the UTC day is the one
    // the date filters use, so that is the one printed.
    expect(fmtDateTimeUtc('2026-10-31 16:15:00')).toBe('Oct 31, 04:15 PM')
    expect(fmtDateTimeUtc('2026-10-31T23:59:00Z')).toBe('Oct 31, 11:59 PM')
  })

  it('converts a timestamp that carries its own offset', () => {
    expect(fmtDateTimeUtc('2026-11-01T00:15:00+08:00')).toBe('Oct 31, 04:15 PM')
  })

  it('returns an unreadable value as it came', () => {
    expect(fmtDateTimeUtc('not a date')).toBe('not a date')
  })
})

describe('fmtPrice: a coin price keeps the digits that tell two prices apart', () => {
  it('prints big prices to the cent', () => {
    expect(fmtPrice(64210.5)).toBe('$64,210.50')
    expect(fmtPrice(186.4)).toBe('$186.40')
  })

  it('keeps up to four decimals between $1 and $100', () => {
    expect(fmtPrice(86.42)).toBe('$86.42')
    expect(fmtPrice(2.4718)).toBe('$2.4718')
  })

  it('never rounds a sub-dollar entry and exit to the same figure', () => {
    // These both printed "$0.17".
    expect(fmtPrice(0.1712)).toBe('$0.1712')
    expect(fmtPrice(0.1698)).toBe('$0.1698')
    expect(fmtPrice(0.00001234)).toBe('$0.00001234')
    expect(fmtPrice(0.5)).toBe('$0.50')
    expect(fmtPrice(0)).toBe('$0.00')
  })
})

describe('a bare date is a calendar date, in every timezone', () => {
  it('prints the day it names, not the day before', () => {
    // "2026-11-04" parsed as UTC midnight is 3 Nov evening anywhere west of
    // UTC: the invoice page said "Due by November 3" beside a document
    // saying "Nov 4". A bare date is read as LOCAL midnight instead.
    const d = new Date(formatDateInput('2026-11-04'))
    expect(d.getFullYear()).toBe(2026)
    expect(d.getMonth()).toBe(10)
    expect(d.getDate()).toBe(4)
  })

  it('leaves a full timestamp alone', () => {
    expect(formatDateInput('2026-11-04T10:00:00Z')).toBe('2026-11-04T10:00:00Z')
    expect(formatDateInput('2026-11-04 10:00:00')).toBe('2026-11-04 10:00:00')
  })
})

describe('fmtDateTime says the year when it is not this one', () => {
  it('keeps this year short', () => {
    const y = new Date().getFullYear()
    expect(fmtDateTime(`${y}-06-15 12:00:00`)).not.toContain(String(y))
  })

  it('adds the year to a date from another year', () => {
    // "Dec 28, 04:15 PM" for a trade closed the December before is misleading
    // in January: nothing said it was last year's.
    const last = new Date().getFullYear() - 1
    expect(fmtDateTime(`${last}-06-15 12:00:00`)).toContain(String(last))
    expect(fmtDateTimeUtc(`${last}-06-15 12:00:00`)).toContain(String(last))
  })
})
