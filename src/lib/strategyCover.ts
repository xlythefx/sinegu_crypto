/**
 * The pixel-art cover at the top of a strategy's page (2026-12-08): a night
 * sky over a row of pixel candles, ONE CANDLE PER TRADING DAY of the strategy
 * — green for a day that ended in profit, red for a loss, each opening where
 * the day before closed, so the row climbs and falls like its results. The
 * stars and the moon are seeded from the strategy's name, so each strategy
 * keeps the same sky every visit. Pure — the component draws the rects.
 *
 * Fixed colours, never the theme tokens: the cover is a picture, like the
 * invoice document and the P&L share card, and must not change with the theme.
 */
import { tradePnl, utcDay, type StrategyTrade } from './strategyStats'

export const COVER_W = 120
export const COVER_H = 40

const GREEN = '#2fd67a'
const RED = '#ff5a5a'
const STAR = '#e7ecf3'
const MOON = '#f3d48c'
const GRID = '#d9ad55'

export interface PixelRect {
  x: number
  y: number
  w: number
  h: number
  fill: string
  opacity?: number
}

export interface CoverScene {
  rects: PixelRect[]
  /** How many candles were drawn. */
  candles: number
  /** False when there were too few trading days, and the candles are a decorative walk. */
  fromData: boolean
}

/** "VWMA-Reversion" → "VWMA Reversion", "ABCD-v1" → "ABCD v1"; spaced names unchanged. */
export function prettyStrategyName(key: string): string {
  return key.trim().replace(/([A-Za-z0-9])[-_]+(?=[A-Za-z0-9])/g, '$1 ')
}

/** Each UTC day's P&L after fees, summed over the trades given. */
export function dailyFromTrades(trades: StrategyTrade[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const t of trades) {
    const day = utcDay(t.closed_at)
    if (day) out[day] = (out[day] ?? 0) + tradePnl(t)
  }
  return out
}

/** A small seeded random generator (mulberry32) — same name, same sky. */
function seeded(text: string): () => number {
  let h = 1779033703 ^ text.length
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  let a = h >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * The cover's pixels for one strategy. `daily` is its P&L per UTC day; the
 * newest `maxCandles` days become candles. Fewer than 4 trading days draws a
 * seeded walk instead (`fromData: false`), so a new strategy still gets art.
 */
export function coverScene(key: string, daily: Record<string, number>, maxCandles = 26): CoverScene {
  const rand = seeded(key)
  const rects: PixelRect[] = []

  // Stars: single pixels in two brightnesses, plus a few four-point ones.
  for (let i = 0; i < 46; i++) {
    const x = Math.floor(rand() * COVER_W)
    const y = Math.floor(rand() * 20)
    rects.push({ x, y, w: 1, h: 1, fill: STAR, opacity: rand() > 0.6 ? 0.9 : 0.4 })
  }
  for (let i = 0; i < 4; i++) {
    const x = 4 + Math.floor(rand() * (COVER_W - 8))
    const y = 2 + Math.floor(rand() * 12)
    rects.push({ x, y: y - 1, w: 1, h: 3, fill: STAR, opacity: 0.85 })
    rects.push({ x: x - 1, y, w: 3, h: 1, fill: STAR, opacity: 0.85 })
  }

  // The moon: a pixel disc with a bite out of it, upper right.
  const mx = 96 + Math.floor(rand() * 14)
  const my = 6 + Math.floor(rand() * 4)
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (dx * dx + dy * dy > 10) continue
      if ((dx + 1.6) ** 2 + (dy - 1) ** 2 < 6) continue
      rects.push({ x: mx + dx, y: my + dy, w: 1, h: 1, fill: MOON })
    }
  }

  // The floor: two dotted lines, like a chart's grid.
  for (let x = 0; x < COVER_W; x += 2) {
    rects.push({ x, y: 35, w: 1, h: 1, fill: GRID, opacity: 0.35 })
    if (x % 4 === 0) rects.push({ x, y: 38, w: 1, h: 1, fill: GRID, opacity: 0.2 })
  }

  // The candles: one per trading day, each opening where the last closed.
  const days = Object.keys(daily).sort()
  const fromData = days.length >= 4
  const moves = fromData
    ? days.slice(-maxCandles).map((d) => daily[d])
    : Array.from({ length: 20 }, () => (rand() - 0.42) * 10)
  let level = 0
  const bodies = moves.map((move) => {
    const open = level
    level += move
    return { open, close: level, up: move >= 0 }
  })
  const values = bodies.flatMap((b) => [b.open, b.close])
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const top = 13
  const bottom = 33
  const y = (v: number) => (hi === lo ? (top + bottom) / 2 : bottom - ((v - lo) / (hi - lo)) * (bottom - top))
  const step = 4
  const x0 = COVER_W - 3 - bodies.length * step
  bodies.forEach((b, i) => {
    const x = x0 + i * step
    const yTop = Math.round(Math.min(y(b.open), y(b.close)))
    const yBot = Math.round(Math.max(y(b.open), y(b.close)))
    const fill = b.up ? GREEN : RED
    const wickUp = 1 + Math.floor(rand() * 2)
    const wickDown = 1 + Math.floor(rand() * 2)
    const opacity = fromData ? 1 : 0.55
    rects.push({ x: x + 1, y: yTop - wickUp, w: 1, h: wickUp, fill, opacity })
    rects.push({ x, y: yTop, w: 3, h: Math.max(1, yBot - yTop), fill, opacity })
    rects.push({ x: x + 1, y: Math.max(yTop + 1, yBot), w: 1, h: wickDown, fill, opacity })
  })

  return { rects, candles: bodies.length, fromData }
}
