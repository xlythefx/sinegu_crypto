import { describe, expect, it } from 'vitest'
import { cellOnBasis, earningsCsv, monthLabel, pctWorking, showRow } from './monthlyEarnings'
import { toCsv } from './csv'
import type { EarningsRow, MonthlyEarningsData } from '../types/monthlyEarnings'

const cell = { pnl: -124.39, pnl_gross: -40.1, fees: 84.29, pct: -0.73, pct_gross: -0.24, trades: 30 }
const row = (name: string, role: EarningsRow['role']): EarningsRow => ({
  uni_id: name, name, role, exchanges: ['binance'], connected: true, months: {}, total: cell,
})

describe('monthly earnings helpers', () => {
  it('names a month', () => {
    expect(monthLabel('2026-11')).toBe('Nov 2026')
    expect(monthLabel('2026-05')).toBe('May 2026')
  })

  it('reads a cell on the basis in view', () => {
    expect(cellOnBasis(cell, 'net')).toEqual({ pnl: -124.39, pct: -0.73 })
    expect(cellOnBasis(cell, 'gross')).toEqual({ pnl: -40.1, pct: -0.24 })
  })

  it('says what the % is, and why it can point the other way from the $', () => {
    expect(pctWorking(cell, 'net')).toMatch(/^−0\.73% = each day's % added/)
    expect(pctWorking(cell, 'net')).not.toContain('other way')
    // +0.95% beside −$124: money moved during the month.
    expect(pctWorking({ ...cell, pct: 0.95 }, 'net')).toContain('points the other way from −$124.39')
    expect(pctWorking({ ...cell, unmeasured_days: 2 }, 'net')).toContain('2 day(s) with no balance on record')
    expect(pctWorking({ ...cell, pct: null, pct_gross: null }, 'net')).toBeNull()
  })

  it('filters by role and name', () => {
    expect(showRow(row('House', 'master'), 'customers', '')).toBe(false)
    expect(showRow(row('House', 'master'), 'house', '')).toBe(true)
    expect(showRow(row('Alice Sample', 'customer'), 'all', 'ali')).toBe(true)
    expect(showRow(row('Alice Sample', 'customer'), 'all', 'bob')).toBe(false)
  })

  it('exports one CSV line per user per month, then since the start', () => {
    const data: MonthlyEarningsData = {
      exchange: null,
      months: ['2026-10', '2026-11'],
      rows: [{ ...row('=Sample, Co', 'customer'), months: { '2026-11': cell } }],
      customers_total: { months: {}, total: { pnl: 0, pnl_gross: 0, fees: 0, trades: 0 } },
    }
    const lines = toCsv(earningsCsv(data, data.rows)).trimEnd().split('\r\n')
    expect(lines).toHaveLength(3) // header, Nov 2026 (no October line), since start
    expect(lines[0]).toBe(
      'User,Role,Exchanges,Status,Month,Profit after fees ($),Profit before fees ($),Exchange fees ($),Return after fees (%),Return before fees (%),Trades',
    )
    // A name that starts like a formula stays text; a comma is quoted.
    expect(lines[1]).toBe(`"'=Sample, Co",Customer,Binance,Connected,2026-11,-124.39,-40.1,84.29,-0.73,-0.24,30`)
    expect(lines[2]).toContain(',Since start,')
  })
})
