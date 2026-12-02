import { describe, expect, it } from 'vitest'
import { fmtDateTimeUtc } from './format'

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
