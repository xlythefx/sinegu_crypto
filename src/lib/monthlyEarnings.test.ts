import { describe, expect, it } from 'vitest'
import { cellOnBasis, monthLabel, showRow, signsDisagree } from './monthlyEarnings'
import type { EarningsRow } from '../types/monthlyEarnings'

const cell = { pnl: -124.39, pnl_gross: -40.1, fees: 84.29, pct: 0.95, pct_gross: 1.6, trades: 30 }
const row = (name: string, role: EarningsRow['role']): EarningsRow => ({
  uni_id: name, name, role, exchanges: ['binance'], connected: true, months: {}, total: cell,
})

describe('monthly earnings helpers', () => {
  it('names a month', () => {
    expect(monthLabel('2026-11')).toBe('Nov 2026')
    expect(monthLabel('2026-05')).toBe('May 2026')
  })

  it('reads a cell on the basis in view', () => {
    expect(cellOnBasis(cell, 'net')).toEqual({ pnl: -124.39, pct: 0.95 })
    expect(cellOnBasis(cell, 'gross')).toEqual({ pnl: -40.1, pct: 1.6 })
  })

  it('flags a month whose dollars and % point different ways', () => {
    expect(signsDisagree(-124.39, 0.95)).toBe(true)
    expect(signsDisagree(282.77, 1.73)).toBe(false)
    expect(signsDisagree(-0.004, 1.2)).toBe(false) // a rounding-sized dollar is no disagreement
    expect(signsDisagree(10, null)).toBe(false)
  })

  it('filters by role and name', () => {
    expect(showRow(row('House', 'master'), 'customers', '')).toBe(false)
    expect(showRow(row('House', 'master'), 'house', '')).toBe(true)
    expect(showRow(row('Alice Sample', 'customer'), 'all', 'ali')).toBe(true)
    expect(showRow(row('Alice Sample', 'customer'), 'all', 'bob')).toBe(false)
  })
})
