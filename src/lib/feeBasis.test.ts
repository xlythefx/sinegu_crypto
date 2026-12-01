import { describe, expect, it } from 'vitest'
import { basisLabel, onBasis, otherBasisTitle, parseFeeBasis } from './feeBasis'
import { periodReturn, periodReturnOnBasis } from './periodReturn'
import type { DailyReturn } from '../types/analytics'

describe('fee basis', () => {
  it('opens on after fees, whatever storage holds', () => {
    expect(parseFeeBasis(null)).toBe('net')
    expect(parseFeeBasis('nonsense')).toBe('net')
    expect(parseFeeBasis('gross')).toBe('gross')
    expect(parseFeeBasis('net')).toBe('net')
  })

  it('names the basis and the other one', () => {
    expect(basisLabel('net')).toBe('after fees')
    expect(basisLabel('gross')).toBe('before fees')
    expect(otherBasisTitle('net')).toBe('Before fees')
    expect(otherBasisTitle('gross')).toBe('After fees')
  })

  it('picks the after-fees twin, and falls back when an older API sent none', () => {
    expect(onBasis('net', 75, 50)).toBe(50)
    expect(onBasis('gross', 75, 50)).toBe(75)
    expect(onBasis('net', 75, undefined)).toBe(75)
    // null is an answer ("nothing to measure"), not a missing twin.
    expect(onBasis<number | null>('net', 1.2, null)).toBeNull()
  })
})

describe('period return on a basis', () => {
  // Two days on 1,000 of capital: +10 / +12 before fees, +8 / +9 after —
  // the API's saved days (the browser adds them, it never divides).
  const entries: [string, number, number][] = [
    ['2026-11-01', 10, 8],
    ['2026-11-02', 12, 9],
  ]
  const capital = { '2026-11-01': 1000, '2026-11-02': 1000 }
  const day = (pnl: number, pnlGross: number) =>
    ({ start_balance: 1000, pnl, pnl_gross: pnlGross, pct: pnl / 10, pct_gross: pnlGross / 10, trades: 1 }) as DailyReturn
  const saved = { '2026-11-01': day(8, 10), '2026-11-02': day(9, 12) }
  const r = periodReturn(entries, '2026-11-01', '2026-11-02', saved, capital, false)

  it('is the result as computed after fees', () => {
    expect(periodReturnOnBasis(r, 'net')).toBe(r)
    expect(r.added).toBe(1.7) // 0.8 + 0.9
    expect(r.addedGross).toBe(2.2) // 1.0 + 1.2
  })

  it('swaps every lead figure for its twin before fees', () => {
    const g = periodReturnOnBasis(r, 'gross')
    expect(g.added).toBe(2.2)
    expect(g.addedGross).toBe(1.7) // the OTHER basis, for the second line
    expect(g.days.map((d) => d.pct)).toEqual([1, 1.2])
    expect(g.days.map((d) => d.pnl)).toEqual([10, 12])
    expect(g.days.map((d) => d.running)).toEqual([1, 2.2])
    expect(r.days.map((d) => d.running)).toEqual([0.8, 1.7])
  })
})
