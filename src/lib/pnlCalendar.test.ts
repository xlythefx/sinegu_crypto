import { describe, expect, it } from 'vitest'
import { cellAmount, cellFigures } from './pnlCalendar'

describe('a calendar cell never prints a coloured nothing', () => {
  it('keeps whole dollars from $10 up', () => {
    expect(cellAmount(42.4)).toBe('+$42')
    expect(cellAmount(-107.6)).toBe('−$108')
  })

  it('shows the cents of a small day', () => {
    // These used to read "+$0" and "−$0".
    expect(cellAmount(0.4)).toBe('+$0.4')
    expect(cellAmount(-0.35)).toBe('−$0.3')
    expect(cellAmount(9.5)).toBe('+$9.5')
    expect(cellAmount(0.02)).toBe('+$0.02')
  })

  it('prints a dash for a flat day', () => {
    expect(cellAmount(0)).toBe('—')
    expect(cellFigures(0, 0, true, 2)).toEqual({ lead: '—', second: null })
  })
})
