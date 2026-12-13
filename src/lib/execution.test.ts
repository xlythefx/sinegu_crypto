import { describe, expect, it } from 'vitest'
import {
  dayAt,
  dayIndex,
  daySpan,
  executionSteps,
  fmtAxisBps,
  fmtAxisMs,
  fmtBps,
  fmtCost,
  fmtMs,
  gapWords,
  orderVerb,
  signalLogLink,
  slipTone,
} from './execution'
import type { TradeLogExecution } from '../types/execution'

const exec = (over: Partial<TradeLogExecution> = {}): TradeLogExecution => ({
  signalPrice: 100,
  arrival: { bid: 100.02, ask: 100.04, mid: 100.03, spreadBps: 2, quoteMs: 40 },
  moveBeforeBps: 3,
  master: { account: 'master', price: 100.06, slipSignalBps: 6, slipArrivalBps: 3, firstFillMs: 180 },
  fills: 2,
  firstFillMs: 180,
  lastFillMs: 420,
  slipSignalBps: 8,
  customersGapBps: 4,
  accounts: {},
  ...over,
})

describe('fmtBps', () => {
  it('signs and rounds', () => {
    expect(fmtBps(3.44)).toBe('+3.4 bp')
    expect(fmtBps(-1.25)).toBe('−1.3 bp')
    expect(fmtBps(0.01)).toBe('0.0 bp')
    expect(fmtBps(-0.04)).toBe('0.0 bp')
  })
  it('shows a dash for no figure', () => {
    expect(fmtBps(null)).toBe('—')
    expect(fmtBps(undefined)).toBe('—')
    expect(fmtBps(Number.NaN)).toBe('—')
  })
})

describe('slipTone', () => {
  it('worse is bad, better is good, a hair is neither', () => {
    expect(slipTone(2)).toBe('bad')
    expect(slipTone(-2)).toBe('good')
    expect(slipTone(0.4)).toBe('neutral')
    expect(slipTone(-0.4)).toBe('neutral')
    expect(slipTone(null)).toBe('neutral')
  })
})

describe('fmtMs and fmtCost', () => {
  it('words a duration', () => {
    expect(fmtMs(185.4)).toBe('185 ms')
    expect(fmtMs(1240)).toBe('1.24 s')
    expect(fmtMs(12_500)).toBe('12.5 s')
    expect(fmtMs(null)).toBe('—')
  })
  it('words a cost as lost or saved', () => {
    expect(fmtCost(0.444)).toBe('$0.44 lost')
    expect(fmtCost(-0.1)).toBe('$0.10 saved')
    expect(fmtCost(0.001)).toBe('$0.00')
    expect(fmtCost(null)).toBe('—')
  })
})

describe('orderVerb', () => {
  it('names the side of the order', () => {
    expect(orderVerb('BUY')).toBe('bought')
    expect(orderVerb('EXIT_SHORT')).toBe('bought')
    expect(orderVerb('SELL')).toBe('sold')
    expect(orderVerb('EXIT_LONG')).toBe('sold')
  })
})

describe('executionSteps', () => {
  it('runs signal → market on arrival → master', () => {
    expect(executionSteps(exec(), 'BUY')).toEqual([
      { label: 'Signal', price: 100, bps: null },
      { label: 'Market on arrival', price: 100.03, bps: 3 },
      { label: 'Master bought', price: 100.06, bps: 6 },
    ])
  })
  it('leaves out what was not recorded', () => {
    expect(executionSteps(exec({ arrival: null }), 'SELL')?.map((s) => s.label)).toEqual(['Signal', 'Master sold'])
  })
  it('has nothing to show with no price or nothing to compare', () => {
    expect(executionSteps(null, 'BUY')).toBeNull()
    expect(executionSteps(exec({ signalPrice: null }), 'BUY')).toBeNull()
    expect(executionSteps(exec({ arrival: null, master: null }), 'BUY')).toBeNull()
  })
})

describe('gapWords', () => {
  it('says worse, better or the same', () => {
    expect(gapWords(4)).toBe('4.0 bp worse than the master')
    expect(gapWords(-1.5)).toBe('1.5 bp better than the master')
    expect(gapWords(0.2)).toBe('about the same as the master')
    expect(gapWords(null)).toBeNull()
  })
})

describe('day window', () => {
  it('counts both ends', () => {
    expect(daySpan('2026-12-01', '2026-12-13')).toBe(13)
    expect(daySpan('2026-12-13', '2026-12-13')).toBe(1)
    expect(daySpan('2026-12-13', '2026-12-01')).toBe(1)
  })
  it('places a day and finds it again', () => {
    expect(dayIndex('2026-11-30', '2026-12-02')).toBe(2)
    expect(dayAt('2026-11-30', 2)).toBe('2026-12-02')
  })
})

describe('axis labels', () => {
  it('prints round durations and basis points', () => {
    expect(fmtAxisMs(0)).toBe('0')
    expect(fmtAxisMs(250)).toBe('250 ms')
    expect(fmtAxisMs(1500)).toBe('1.5 s')
    expect(fmtAxisBps(0)).toBe('0')
    expect(fmtAxisBps(2)).toBe('+2 bp')
    expect(fmtAxisBps(-1.5)).toBe('−1.5 bp')
  })
})

describe('signalLogLink', () => {
  it('narrows the Signal Log to the fill’s day, coin and account', () => {
    const url = signalLogLink({ exchange: 'binance', coin: 'LTCUSDT', at: '2026-12-12T14:15:03Z', account: 'master' })
    const q = new URLSearchParams(url.split('?')[1])
    expect(url.startsWith('/admin/trade-logs?')).toBe(true)
    expect(Object.fromEntries(q)).toEqual({
      exchange: 'binance',
      ticker: 'LTCUSDT',
      date: 'custom',
      from: '2026-12-12',
      to: '2026-12-12',
      account: 'master',
    })
  })
  it('leaves the dates open with no time', () => {
    expect(signalLogLink({ exchange: 'binance', coin: 'LTCUSDT', at: null, account: '' })).toBe(
      '/admin/trade-logs?exchange=binance&ticker=LTCUSDT',
    )
  })
})
