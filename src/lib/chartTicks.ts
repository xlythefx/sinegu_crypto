/**
 * Round numbers for a chart's value axis, and the short labels printed beside
 * them. A chart with an axis can be read without hovering; one without makes
 * every bar a guess (DESIGN.md, "Charts").
 *
 * Axis labels are layout, not figures: the elements that print them carry
 * `data-axis`, so the figures check (`.claude/skills/screenshots/figures.mjs`)
 * leaves them out.
 *
 * Pure — no React.
 */

export interface Ticks {
  /** Ascending tick values, evenly spaced, 0 included whenever it is in range. */
  ticks: number[]
  /** The domain to draw on: the first and last tick, so the top tick sits on the top edge. */
  min: number
  max: number
  step: number
}

/** 1, 2, 2.5, 5 or 10 × a power of ten: a step a reader can count in. */
function niceStep(raw: number): number {
  const mag = 10 ** Math.floor(Math.log10(raw))
  const norm = raw / mag
  const nice = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10
  return nice * mag
}

/** Rounds away float drift (0.1 + 0.2) and turns −0 into 0. */
function clean(v: number): number {
  return Number(v.toPrecision(12)) || 0
}

/**
 * About `count` intervals of a round step covering [lo, hi]. The domain grows
 * outward to the nearest ticks, never inward, so every value stays on the plot.
 * An empty or flat range still gets an axis (0 to 1, or around the one value).
 */
export function niceTicks(lo: number, hi: number, count = 4): Ticks {
  let a = Math.min(lo, hi)
  let b = Math.max(lo, hi)
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    a = 0
    b = 1
  }
  if (a === b) {
    if (a === 0) b = 1
    else {
      const pad = Math.abs(a) * 0.5
      a -= pad
      b += pad
    }
  }
  const step = niceStep((b - a) / Math.max(1, count))
  // The small nudges keep a value that sits exactly on a tick from adding a step.
  const first = Math.floor(a / step + 1e-9)
  const last = Math.ceil(b / step - 1e-9)
  const ticks: number[] = []
  for (let i = first; i <= last; i++) ticks.push(clean(i * step))
  return { ticks, min: ticks[0], max: ticks[ticks.length - 1], step }
}

/**
 * The same, centred on zero: the largest move either way sets both ends, so a
 * bar's direction reads on its own (the Daily P&L chart).
 */
export function symmetricTicks(bound: number, count = 4): Ticks {
  const b = Math.abs(bound) || 1
  return niceTicks(-b, b, count)
}

/**
 * A money tick: "$0", "$250", "−$50", "$2.5", "$1.5k", "$12k", "$2.4M".
 * Decimals only where the step has them, so a small account's axis is not five
 * copies of "$0" and a 2.5 step never prints as "$3".
 */
export function fmtAxisMoney(value: number, step = 1): string {
  const abs = Math.abs(value)
  const sign = value < 0 ? '−' : ''
  if (abs >= 1_000_000) return `${sign}$${short(abs / 1_000_000)}M`
  if (abs >= 1_000) return `${sign}$${short(abs / 1_000)}k`
  const decimals = Number.isInteger(step) ? 0 : Math.min(2, (String(clean(step)).split('.')[1] ?? '').length)
  return `${sign}$${Number(abs.toFixed(decimals))}`
}

/** 1.5 → "1.5", 12 → "12", 1.25 → "1.25", 250 → "250". */
function short(n: number): string {
  return n >= 100 ? n.toFixed(0) : String(Number(n.toFixed(2)))
}
