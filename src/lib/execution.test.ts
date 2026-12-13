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
  fmtAxisPctOfBps,
  fmtAxisUsd,
  fmtPctOfBps,
  fmtUsdShort,
  journeyStops,
  placeSentence,
  signalLogLink,
  slipTone,
  slipVs,
  slipWords,
  splitSentence,
} from './execution'
import type { ExecutionPlace, ExecutionSplit, ExecutionSummary, TradeLogExecution } from '../types/execution'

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

describe('the Overview in plain words', () => {
  it('turns basis points into a percentage and words', () => {
    expect(fmtPctOfBps(15.2)).toBe('0.15%')
    expect(fmtPctOfBps(-2.85)).toBe('0.03%')
    expect(slipWords(15.2)).toBe('0.15% worse')
    expect(slipWords(-2)).toBe('0.02% better')
    expect(slipWords(0.3)).toBe('about the same')
    expect(slipWords(null)).toBe('not measured')
    expect(slipVs(15.2, 'the alert')).toBe('0.15% worse than the alert')
    expect(slipVs(0.2, 'the master')).toBe('about the same as the master')
    expect(fmtAxisPctOfBps(0)).toBe('0')
    expect(fmtAxisPctOfBps(10)).toBe('+0.1%')
    expect(fmtAxisPctOfBps(-5)).toBe('−0.05%')
  })

  it('prints dollars short', () => {
    expect(fmtUsdShort(522.35)).toBe('$522')
    expect(fmtUsdShort(12.4)).toBe('$12.40')
    expect(fmtUsdShort(-18.42)).toBe('$18.42')
    expect(fmtUsdShort(3_400_000)).toBe('$3.40M')
    expect(fmtAxisUsd(0)).toBe('0')
    expect(fmtAxisUsd(150)).toBe('$150')
    expect(fmtAxisUsd(1500)).toBe('$1.5k')
  })

  const summary = (over: Partial<ExecutionSummary> = {}): ExecutionSummary => ({
    signals: 10, fills: 50, notional_usd: 1000, first_order_ms: 40, last_order_ms: 95,
    first_fill_ms: 190, first_fill_p90_ms: 390, last_fill_ms: 450, transit_ms: 1310,
    slip_signal_bps: 15, slip_arrival_bps: 5, move_before_bps: 10, spread_bps: 2,
    customers_gap_bps: 3, cost_signal_usd: 500, cost_arrival_usd: 170, fills_with_quote: 20,
    ...over,
  })

  it('lays a typical signal out in time, alert first', () => {
    expect(journeyStops(summary()).map((s) => [s.key, s.ms])).toEqual([
      ['fired', -1310],
      ['arrived', 0],
      ['first_order', 40],
      ['last_order', 95],
      ['fill', 190],
      ['last_fill', 450],
    ])
  })

  it('leaves out what is not known', () => {
    // No alert time, no engine order times (before 13 Dec 2026).
    const stops = journeyStops(summary({ transit_ms: null, first_order_ms: null, last_order_ms: null }))
    expect(stops.map((s) => s.key)).toEqual(['arrived', 'fill', 'last_fill'])
    // One account only: the last order IS the first, the last fill IS the fill.
    const one = journeyStops(summary({ last_order_ms: 40, last_fill_ms: 190 }))
    expect(one.map((s) => s.key)).toEqual(['fired', 'arrived', 'first_order', 'fill'])
  })

  const split = (over: Partial<ExecutionSplit> = {}): ExecutionSplit => ({
    signals: 5, fills: 20, notional_usd: 5000, total_bps: 15, before_bps: 10, ours_bps: 5,
    total_usd: 7.5, before_usd: 5, ours_usd: 2.5, ...over,
  })

  it('says where the price difference came from', () => {
    expect(splitSentence(split())).toBe(
      'Of the 0.15% worse against the alert’s price, 0.10% had already happened before the alert reached us, and 0.05% was our own part.',
    )
    expect(splitSentence(split({ ours_bps: -1, before_bps: 16 }))).toContain('and 0.01% in our favour was our own part')
    expect(splitSentence(split({ ours_bps: 0.2, before_bps: 14.8 }))).toContain('next to nothing was our own part')
    expect(splitSentence(split({ fills: 0 }))).toBeNull()
    expect(splitSentence(undefined)).toBeNull()
  })

  const place = (n: number, bps: number | null, fills = 10): ExecutionPlace => ({
    place: n, label: n === 6 ? '6th and later' : `${n}${['st', 'nd', 'rd'][n - 1] ?? 'th'}`, fills,
    first_fill_ms: 100 * n, slip_signal_bps: bps, slip_arrival_bps: null, customers_gap_bps: null,
  })

  it('compares the first place in line with the last', () => {
    expect(placeSentence([place(1, 2.9), place(2, 3.1), place(4, 4.2)])).toBe(
      'The 4th account in line paid 0.01% more than the first one, against the alert’s price.',
    )
    expect(placeSentence([place(1, 2), place(6, 6)])).toBe(
      'Accounts 6th in line or later paid 0.04% more than the first one, against the alert’s price.',
    )
    expect(placeSentence([place(1, 3), place(2, 3.2)])).toBe('The 2nd account in line paid about the same as the first one.')
    // Too few fills to say anything about the later place.
    expect(placeSentence([place(1, 3), place(2, 9, 2)])).toBeNull()
  })
})
