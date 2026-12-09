import { describe, expect, it } from 'vitest'
import { fmtAxisMoney, niceTicks, symmetricTicks } from './chartTicks'

describe('niceTicks', () => {
  it('covers a profit curve with round hundreds', () => {
    // 348.83 / 4 = 87.2 → a step of 100, so the axis reads $0 … $400.
    expect(niceTicks(0, 348.83)).toEqual({ ticks: [0, 100, 200, 300, 400], min: 0, max: 400, step: 100 })
  })

  it('spans a loss below zero and keeps 0 as a tick', () => {
    // (41.74 + 27.22) / 4 = 17.24 → step 20; −27.22 rounds out to −40.
    const t = niceTicks(-27.22, 41.74)
    expect(t.ticks).toEqual([-40, -20, 0, 20, 40, 60])
    expect(t.ticks).toContain(0)
    expect(t.min).toBeLessThanOrEqual(-27.22)
    expect(t.max).toBeGreaterThanOrEqual(41.74)
  })

  it('grows the domain outward only: a value on a tick stays the edge', () => {
    expect(niceTicks(0, 200).ticks).toEqual([0, 50, 100, 150, 200])
  })

  it('uses 2.5 steps where they read better than 5', () => {
    // 9 / 4 = 2.25 → 2.5.
    expect(niceTicks(0, 9).ticks).toEqual([0, 2.5, 5, 7.5, 10])
  })

  it('prints small steps without float noise', () => {
    // 0.3 / 4 = 0.075 → 0.1; 0.1 + 0.2 must read 0.3, not 0.30000000000000004.
    expect(niceTicks(0, 0.3).ticks).toEqual([0, 0.1, 0.2, 0.3])
  })

  it('gives an empty chart an axis of its own', () => {
    expect(niceTicks(0, 0)).toMatchObject({ min: 0, max: 1 })
  })

  it('opens a flat non-zero range around its one value', () => {
    const t = niceTicks(100, 100)
    expect(t.min).toBeLessThan(100)
    expect(t.max).toBeGreaterThan(100)
  })

  it('never returns -0', () => {
    expect(Object.is(niceTicks(-5, 5).ticks.find((v) => v === 0), 0)).toBe(true)
  })
})

describe('symmetricTicks', () => {
  it('puts zero exactly in the middle', () => {
    // ±41.74 → step 25 → ±50.
    expect(symmetricTicks(41.74)).toEqual({ ticks: [-50, -25, 0, 25, 50], min: -50, max: 50, step: 25 })
  })

  it('reads the bound as a size, whatever its sign', () => {
    expect(symmetricTicks(-41.74).ticks).toEqual([-50, -25, 0, 25, 50])
  })

  it('still draws an axis when every bar is zero', () => {
    const t = symmetricTicks(0)
    expect(t.min).toBe(-t.max)
    expect(t.max).toBeGreaterThan(0)
  })
})

describe('fmtAxisMoney', () => {
  it('prints whole dollars on a whole step', () => {
    expect(fmtAxisMoney(0)).toBe('$0')
    expect(fmtAxisMoney(250, 50)).toBe('$250')
    expect(fmtAxisMoney(-50, 25)).toBe('−$50')
  })

  it('shortens thousands and millions', () => {
    expect(fmtAxisMoney(1500, 500)).toBe('$1.5k')
    expect(fmtAxisMoney(12000, 2000)).toBe('$12k')
    expect(fmtAxisMoney(-2_400_000, 200_000)).toBe('−$2.4M')
    expect(fmtAxisMoney(250_000, 50_000)).toBe('$250k')
  })

  it('keeps decimals only when the step has them', () => {
    expect(fmtAxisMoney(0.5, 0.5)).toBe('$0.5')
    expect(fmtAxisMoney(0.25, 0.05)).toBe('$0.25')
    expect(fmtAxisMoney(0, 0.05)).toBe('$0')
  })

  it('never rounds a 2.5 step into a wrong label', () => {
    expect(fmtAxisMoney(2.5, 2.5)).toBe('$2.5')
    expect(fmtAxisMoney(5, 2.5)).toBe('$5')
    expect(fmtAxisMoney(1250, 250)).toBe('$1.25k')
  })
})
