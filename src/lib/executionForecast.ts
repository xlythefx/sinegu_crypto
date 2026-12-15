/**
 * Admin → Execution quality → Forecast (2026-12-15): what the price
 * difference on our fills is likely to cost over the next week, month or
 * quarter, as a range rather than one guess. A Monte Carlo "bootstrap": the
 * past days in view, quiet ones included, are drawn at random with
 * replacement, `horizon` of them added up, thousands of times. The spread of
 * those totals is the range. Each day keeps its own volume and its own luck,
 * so a busy, costly day stays one possible day. Pure, no React; seeded, so
 * the same view always draws the same picture.
 */

import { dayAt, daySpan, dayIndex } from './execution'
import { fillCost, percentileOf, type SlipBasis } from './executionFills'
import type { ExecutionFill } from '../types/execution'

export const FORECAST_RUNS = 4_000

/** Below this many past days the page warns that the range is a rough one. */
export const FORECAST_MIN_DAYS = 14

export const HORIZONS = [7, 30, 90] as const
export type Horizon = (typeof HORIZONS)[number]

/** Dollars per UTC day across the window, 0 on a day with no fills. */
export function dailyCosts(fills: ExecutionFill[], from: string, to: string, basis: SlipBasis): number[] {
  const out = Array.from({ length: daySpan(from, to) }, () => 0)
  for (const f of fills) {
    const i = dayIndex(from, f.day)
    if (i < 0 || i >= out.length) continue
    out[i] += fillCost(f, basis) ?? 0
  }
  return out
}

/** The window's days with their dollars, for a hover or a check. */
export function dailyCostRows(fills: ExecutionFill[], from: string, to: string, basis: SlipBasis) {
  return dailyCosts(fills, from, to, basis).map((usd, i) => ({ day: dayAt(from, i), usd }))
}

export interface ForecastBand {
  day: number
  p5: number
  p25: number
  p50: number
  p75: number
  p95: number
}

export interface Forecast {
  horizon: number
  runs: number
  /** Past days drawn from, and how many of them had fills. */
  sourceDays: number
  activeDays: number
  /** The running total's range after each future day (1 … horizon). */
  bands: ForecastBand[]
  /** Every run's total, ascending: `chanceAtLeast` reads it. */
  finals: Float64Array
  final: ForecastBand
  /** The plain average day × horizon (what a single-number forecast would say). */
  average: number
}

/** mulberry32: small, fast, seeded. */
function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The same days always draw the same runs. */
function seedOf(daily: number[], horizon: number): number {
  let h = 2166136261 ^ horizon
  for (const v of daily) {
    h ^= Math.round(v * 100)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/**
 * `volume` scales every past day (2 = twice as much traded at the same
 * prices): the cost of a basis point grows with the size it is paid on.
 * Null when there is no past day to draw from.
 */
export function forecastCost(
  daily: number[],
  horizon: number,
  { runs = FORECAST_RUNS, volume = 1 }: { runs?: number; volume?: number } = {},
): Forecast | null {
  const n = daily.length
  if (n === 0 || horizon < 1 || runs < 1) return null
  const next = rng(seedOf(daily, horizon))
  // paths[d * runs + r] = run r's running total after day d + 1.
  const paths = new Float64Array(horizon * runs)
  for (let r = 0; r < runs; r++) {
    let total = 0
    for (let d = 0; d < horizon; d++) {
      total += daily[Math.floor(next() * n)] * volume
      paths[d * runs + r] = total
    }
  }
  const band = (d: number): ForecastBand => {
    const day = paths.slice(d * runs, (d + 1) * runs).sort()
    return {
      day: d + 1,
      p5: percentileOf(day, 5) as number,
      p25: percentileOf(day, 25) as number,
      p50: percentileOf(day, 50) as number,
      p75: percentileOf(day, 75) as number,
      p95: percentileOf(day, 95) as number,
    }
  }
  const bands = Array.from({ length: horizon }, (_, d) => band(d))
  const finals = paths.slice((horizon - 1) * runs, horizon * runs).sort()
  const mean = daily.reduce((s, v) => s + v, 0) / n
  return {
    horizon,
    runs,
    sourceDays: n,
    activeDays: daily.filter((v) => v !== 0).length,
    bands,
    finals,
    final: bands[horizon - 1],
    average: mean * volume * horizon,
  }
}

/** Share of runs whose total reached `usd` or more, 0–1. */
export function chanceAtLeast(finals: Float64Array, usd: number): number {
  if (finals.length === 0) return 0
  let lo = 0
  let hi = finals.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (finals[mid] < usd) lo = mid + 1
    else hi = mid
  }
  return (finals.length - lo) / finals.length
}
