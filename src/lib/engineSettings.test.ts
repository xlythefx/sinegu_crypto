import { describe, expect, it } from 'vitest'
import { fmtSeconds, fmtSetting } from './engineSettings'

const v = (unit: string, value: unknown, key = 'x') => fmtSetting({ key, unit, value })

describe('fmtSeconds', () => {
  it('picks the unit a person would say', () => {
    expect(fmtSeconds(20)).toBe('20 s')
    expect(fmtSeconds(2.5)).toBe('2.5 s')
    expect(fmtSeconds(180)).toBe('3 min')
    expect(fmtSeconds(90)).toBe('90 s')
    expect(fmtSeconds(3600)).toBe('1 h')
    expect(fmtSeconds(5400)).toBe('1.5 h')
  })
})

describe('fmtSetting', () => {
  it('switches and credentials say on / off, never a value', () => {
    expect(v('bool', true)).toEqual({ text: 'On', tone: 'on' })
    expect(v('bool', false)).toEqual({ text: 'Off', tone: 'off' })
    expect(v('set', true)).toEqual({ text: 'Set', tone: 'on' })
    expect(v('set', false)).toEqual({ text: 'Not set', tone: 'off' })
  })
  it('words numbers by unit', () => {
    expect(v('usd', 1000).text).toBe('$1,000')
    expect(v('seconds', 30).text).toBe('30 s')
    expect(v('count', 16).text).toBe('16')
    expect(v('leverage', 25).text).toBe('25×')
    expect(v('leverage', 0).text).toBe('the account’s own')
  })
  it('words lists', () => {
    expect(v('leverage_list', [15, 10]).text).toBe('15×, 10×')
    expect(v('leverage_list', [])).toEqual({ text: 'None', tone: 'off' })
    expect(v('list', ['binance', 'mexc'], 'exchanges').text).toBe('Binance, MEXC')
    expect(v('list', ['BTCUSDT']).text).toBe('BTCUSDT')
    expect(v('list', [])).toEqual({ text: 'None', tone: 'off' })
  })
  it('words a fee per venue as a percentage', () => {
    expect(v('rate_map', { binance: 0.0005, mexc: 0.0002 }).text).toBe('Binance 0.05% · MEXC 0.02%')
  })
  it('falls back to the text', () => {
    expect(v('text', 'UTC').text).toBe('UTC')
    expect(v('text', '').text).toBe('—')
    expect(v('something_new', 'x').text).toBe('x')
  })
})
