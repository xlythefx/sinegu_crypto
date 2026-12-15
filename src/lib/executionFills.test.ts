import { describe, expect, it } from 'vitest'
import {
  fasterSaving,
  fillCost,
  fitAt,
  fillSlip,
  heatmap,
  measurable,
  measuredFrom,
  thinBasis,
  percentileOf,
  searchFills,
  slipDistribution,
  sortFills,
  speedFit,
  speedPoints,
} from './executionFills'
import { chanceAtLeast, dailyCosts, forecastCost } from './executionForecast'
import { pageWindow, paginate } from './paginate'
import type { ExecutionFill } from '../types/execution'

let id = 0
const fill = (over: Partial<ExecutionFill> = {}): ExecutionFill => ({
  trade_log_id: ++id,
  at: '2026-12-10T10:00:00.000Z',
  day: '2026-12-10',
  hour: 10,
  weekday: 4,
  exchange: 'binance',
  coin: 'LTCUSDT',
  action: 'BUY',
  account: 'Alice',
  uni_id: 'u1',
  role: 'customer',
  place: 1,
  line: 2,
  notional_usd: 1000,
  price: 100,
  first_fill_ms: 200,
  slip_signal_bps: 5,
  slip_arrival_bps: 2,
  gap_master_bps: null,
  cost_signal_usd: 0.5,
  cost_arrival_usd: 0.2,
  ...over,
})

describe('which days can be measured', () => {
  // Market prices on arrival exist from 13 Dec only.
  const early = fill({ day: '2026-11-20', slip_arrival_bps: null, cost_arrival_usd: null })
  const late = fill({ day: '2026-12-13' })

  it('starts the count where the price exists, not at the start of the window', () => {
    expect(measurable([early, late], 'arrival')).toHaveLength(1)
    expect(measuredFrom([early, late], 'arrival', '2026-11-16')).toBe('2026-12-13')
    // Against the alert both are measured: the whole window counts.
    expect(measuredFrom([early, late], 'signal', '2026-11-16')).toBe('2026-11-16')
  })

  it('flags "our own part" as a first look when it covers under a quarter of the fills', () => {
    const many = [late, ...Array.from({ length: 4 }, () => fill({ day: '2026-11-20', slip_arrival_bps: null }))]
    expect(thinBasis(many, 'arrival')).toBe(true) // 1 of 5 = 20 %
    expect(thinBasis(many, 'signal')).toBe(false)
    expect(thinBasis([late, early, late], 'arrival')).toBe(false) // 2 of 3
    // Nothing better to switch to: no hint.
    const subOnly = [late, ...Array.from({ length: 4 }, () => fill({ day: '2026-11-20', slip_arrival_bps: null, slip_signal_bps: null }))]
    expect(thinBasis(subOnly, 'arrival')).toBe(false)
  })

  it('keeps quiet days before a coin first traded as real $0 days', () => {
    expect(measuredFrom([late], 'arrival', '2026-11-16')).toBe('2026-11-16')
    expect(measuredFrom([], 'arrival', '2026-11-16')).toBe('2026-11-16')
  })
})

describe('the yardstick', () => {
  it('falls back to the market on arrival for an alert without a price', () => {
    const quantLab = fill({ slip_signal_bps: null, cost_signal_usd: null })
    expect(fillSlip(quantLab, 'signal')).toBe(2)
    expect(fillCost(quantLab, 'signal')).toBe(0.2)
    expect(fillSlip(fill(), 'signal')).toBe(5)
    expect(fillSlip(fill({ slip_arrival_bps: null }), 'arrival')).toBeNull()
  })

  it('reads percentiles the way the API does', () => {
    expect(percentileOf([1, 2, 3, 4], 50)).toBe(2.5)
    expect(percentileOf([], 50)).toBeNull()
  })
})

describe('speed vs price', () => {
  // Price grows 1 bp per 100 ms, exactly: 100 ms → 1 bp … 4,000 ms → 40 bp.
  const line = Array.from({ length: 40 }, (_, i) => fill({ first_fill_ms: (i + 1) * 100, slip_signal_bps: i + 1 }))

  it('finds the trend and calls a perfect one clear', () => {
    const fit = speedFit(speedPoints(line, 'signal'))
    expect(fit.n).toBe(40)
    expect(fit.perHundredMs).toBeCloseTo(1, 6)
    expect(fit.clear).toBe(true)
    expect(fitAt(fit, 1000)).toBeCloseTo(10, 6)
  })

  it('leaves out fills slower than 5 s', () => {
    const fit = speedFit(speedPoints([...line, fill({ first_fill_ms: 60_000, slip_signal_bps: -500 })], 'signal'))
    expect(fit.n).toBe(40)
    expect(fit.perHundredMs).toBeCloseTo(1, 6)
  })

  it('never calls a handful of fills, or noise, a link', () => {
    expect(speedFit(speedPoints(line.slice(0, 10), 'signal')).clear).toBe(false)
    // Fast and slow fills alike: half +10, half −10 at every speed.
    const noise = Array.from({ length: 60 }, (_, i) =>
      fill({ first_fill_ms: (Math.floor(i / 2) + 1) * 50, slip_signal_bps: i % 2 ? 10 : -10 }),
    )
    expect(speedFit(speedPoints(noise, 'signal')).clear).toBe(false)
  })

  it('works out what being faster saves, never below 0 ms', () => {
    const points = speedPoints([fill({ first_fill_ms: 300 }), fill({ first_fill_ms: 50 })], 'signal')
    const fit = { n: 40, perHundredMs: 1, se: 0.1, clear: true, meanMs: 0, meanBps: 0 }
    // 100 ms sooner: the first saves 1 bp of $1,000 = $0.10; the second only
    // 50 ms (it cannot fill before 0 ms) = $0.05.
    const saving = fasterSaving(points, fit, 100)
    expect(saving.usd).toBeCloseTo(0.15, 6)
    expect(saving.bps).toBeCloseTo(0.75, 6)
    expect(saving.actualUsd).toBeCloseTo(1.0, 6)
    // The range: slope 1 ± 2 × 0.1 bp per 100 ms → 0.8 … 1.2 times the saving.
    expect(saving.low).toBeCloseTo(0.12, 6)
    expect(saving.high).toBeCloseTo(0.18, 6)
  })

  it('moves with the slider even when the trend is unclear, with a range through 0', () => {
    const points = speedPoints([fill({ first_fill_ms: 300 }), fill({ first_fill_ms: 500 })], 'signal')
    const fit = { n: 40, perHundredMs: -0.1, se: 0.3, clear: false, meanMs: 0, meanBps: 0 }
    const at100 = fasterSaving(points, fit, 100)
    const at300 = fasterSaving(points, fit, 300)
    expect(at100.usd).toBeCloseTo(-0.02, 6)
    expect(at300.usd).toBeCloseTo(-0.06, 6)
    expect(at300.low).toBeLessThan(0)
    expect(at300.high).toBeGreaterThan(0)
  })
})

describe('the spread of prices', () => {
  it('reads the middle, the tail and the share at or better', () => {
    const values = Array.from({ length: 101 }, (_, i) => i - 20) // −20 … 80
    const d = slipDistribution(values)
    expect(d.n).toBe(101)
    expect(d.p50).toBe(30)
    expect(d.p90).toBe(70)
    expect(d.atOrBetter).toBeCloseTo(21 / 101, 6)
    // Every value is drawn or counted beyond the range.
    expect(d.bins.reduce((s, b) => s + b.count, 0) + d.below + d.above).toBe(101)
    expect(d.below).toBe(1)
    expect(d.above).toBe(1)
  })

  it('is empty without fills', () => {
    expect(slipDistribution([]).bins).toEqual([])
  })
})

describe('the heatmap', () => {
  const fills = [
    fill({ coin: 'LTCUSDT', hour: 10, notional_usd: 1000, slip_signal_bps: 4, cost_signal_usd: 0.4 }),
    fill({ coin: 'LTCUSDT', hour: 10, notional_usd: 3000, slip_signal_bps: 8, cost_signal_usd: 2.4 }),
    fill({ coin: 'RENDERUSDT', hour: 22, weekday: 7, notional_usd: 10000, slip_signal_bps: -1, cost_signal_usd: -1 }),
  ]

  it('weights each cell by size and puts the most traded coin first', () => {
    const map = heatmap(fills, 'coin', 'signal')
    expect(map.rows.map((r) => r.coin)).toEqual(['RENDERUSDT', 'LTCUSDT'])
    const ltc = map.rows[1]
    // (4 × 1,000 + 8 × 3,000) / 4,000 = 7 bp.
    expect(ltc.hours[10]?.bps).toBeCloseTo(7, 6)
    expect(ltc.hours[10]?.fills).toBe(2)
    expect(ltc.hours[10]?.costUsd).toBeCloseTo(2.8, 6)
    expect(ltc.hours[9]).toBeNull()
    expect(map.total.fills).toBe(3)
    expect(map.hours[22]?.bps).toBeCloseTo(-1, 6)
  })

  it('always lists the seven weekdays', () => {
    const map = heatmap(fills, 'weekday', 'signal')
    expect(map.rows.map((r) => r.label)).toEqual([
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ])
    expect(map.rows[3].total.fills).toBe(2)
    expect(map.rows[6].hours[22]?.fills).toBe(1)
    expect(map.rows[0].total.fills).toBe(0)
  })
})

describe('the fill list', () => {
  const a = fill({ account: 'Alice', coin: 'LTCUSDT', at: '2026-12-10T10:00:00.000Z', cost_signal_usd: 1, first_fill_ms: 300 })
  const b = fill({ account: 'Bob', coin: 'RENDERUSDT', role: 'master', at: '2026-12-11T10:00:00.000Z', cost_signal_usd: -2, first_fill_ms: null })
  const c = fill({ account: 'Cara', coin: 'LTCUSDT', at: '2026-12-09T10:00:00.000Z', cost_signal_usd: 3, first_fill_ms: 100 })

  it('searches every word across account, coin and role', () => {
    expect(searchFills([a, b, c], 'ltc').map((f) => f.account)).toEqual(['Alice', 'Cara'])
    expect(searchFills([a, b, c], 'render master').map((f) => f.account)).toEqual(['Bob'])
    expect(searchFills([a, b, c], '  ')).toHaveLength(3)
  })

  it('sorts, with unmeasured figures last either way', () => {
    expect(sortFills([a, b, c], 'newest', 'signal').map((f) => f.account)).toEqual(['Bob', 'Alice', 'Cara'])
    expect(sortFills([a, b, c], 'cost', 'signal').map((f) => f.account)).toEqual(['Cara', 'Alice', 'Bob'])
    expect(sortFills([a, b, c], 'saved', 'signal').map((f) => f.account)).toEqual(['Bob', 'Alice', 'Cara'])
    expect(sortFills([a, b, c], 'slowest', 'signal').map((f) => f.account)).toEqual(['Alice', 'Cara', 'Bob'])
    expect(sortFills([a, b, c], 'fastest', 'signal').map((f) => f.account)).toEqual(['Cara', 'Alice', 'Bob'])
  })
})

describe('the forecast', () => {
  it('adds each day, quiet days as zero', () => {
    const days = dailyCosts(
      [fill({ day: '2026-12-01', cost_signal_usd: 1 }), fill({ day: '2026-12-03', cost_signal_usd: 2 }), fill({ day: '2026-12-03', cost_signal_usd: 0.5 })],
      '2026-12-01',
      '2026-12-04',
      'signal',
    )
    expect(days).toEqual([1, 0, 2.5, 0])
  })

  it('is exact when every day costs the same', () => {
    const f = forecastCost([2, 2, 2], 30)
    expect(f?.final.p5).toBeCloseTo(60, 6)
    expect(f?.final.p95).toBeCloseTo(60, 6)
    expect(f?.bands).toHaveLength(30)
    expect(f?.bands[0].p50).toBeCloseTo(2, 6)
    expect(f?.average).toBeCloseTo(60, 6)
  })

  it('draws a range that holds the average, the same every time', () => {
    const daily = [0, 0, 5, 1, 0, 3, 10, 0, 2, 1, 0, 4, 0, 6]
    const one = forecastCost(daily, 30, { runs: 2000 })
    const two = forecastCost(daily, 30, { runs: 2000 })
    expect(one?.final).toEqual(two?.final)
    const f = one!
    expect(f.final.p5).toBeLessThan(f.average)
    expect(f.final.p95).toBeGreaterThan(f.average)
    // The middle run is near the plain average (32 / 14 × 30 ≈ 68.6).
    expect(Math.abs(f.final.p50 - f.average)).toBeLessThan(10)
    expect(f.activeDays).toBe(8)
    expect(chanceAtLeast(f.finals, -1)).toBe(1)
    expect(chanceAtLeast(f.finals, 10_000)).toBe(0)
  })

  it('scales with the volume traded', () => {
    expect(forecastCost([2, 2], 10, { volume: 3 })?.final.p50).toBeCloseTo(60, 6)
  })

  it('has nothing to say without past days', () => {
    expect(forecastCost([], 30)).toBeNull()
  })
})

describe('pages', () => {
  it('cuts a page and keeps the page in range', () => {
    const items = Array.from({ length: 53 }, (_, i) => i)
    expect(paginate(items, 3, 25)).toMatchObject({ page: 3, pages: 3, total: 53, first: 51, last: 53 })
    expect(paginate(items, 9, 25).page).toBe(3)
    expect(paginate([], 1, 25)).toMatchObject({ page: 1, pages: 1, first: 0, last: 0 })
  })

  it('shows the first, the last and the pages around this one', () => {
    expect(pageWindow(5, 20)).toEqual([1, 'gap', 4, 5, 6, 'gap', 20])
    expect(pageWindow(1, 3)).toEqual([1, 2, 3])
    expect(pageWindow(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })
})
