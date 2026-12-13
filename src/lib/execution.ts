/**
 * Pure helpers for Admin → Execution quality and the Signal Log's execution
 * line (2026-12-13). Slippage is in basis points (1 bp = 0.01 %), positive =
 * worse for us: paid more on a buy, received less on a sale. The API does
 * the measuring (ExecutionQuality); this file only words it.
 */

import { fmtNum } from './format'
import { fmtFillPrice } from './feedCompare'
import type { TradeLogExecution } from '../types/execution'

/** Below this many bp either way, a difference is called "about the same". */
export const SAME_BPS = 0.5

export type SlipTone = 'bad' | 'good' | 'neutral'

/** "+3.4 bp", "−1.2 bp", "0.0 bp"; "—" for no figure. */
export function fmtBps(bps: number | null | undefined, dp = 1): string {
  if (bps === null || bps === undefined || !Number.isFinite(bps)) return '—'
  const rounded = Number(bps.toFixed(dp))
  if (rounded === 0) return `${(0).toFixed(dp)} bp`
  return `${rounded < 0 ? '−' : '+'}${Math.abs(rounded).toFixed(dp)} bp`
}

/** Worse is red, better is green, a hair either way is neither. */
export function slipTone(bps: number | null | undefined): SlipTone {
  if (bps === null || bps === undefined || Math.abs(bps) < SAME_BPS) return 'neutral'
  return bps > 0 ? 'bad' : 'good'
}

export const TONE_TEXT: Record<SlipTone, string> = {
  bad: 'text-red',
  good: 'text-green',
  neutral: 'text-muted',
}

/** "185 ms", "1.24 s"; "—" for none. */
export function fmtMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return '—'
  if (ms < 1000) return `${Math.round(ms)} ms`
  return `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)} s`
}

/** A dollar cost: "$0.44 lost", "$0.10 saved", "$0.00". */
export function fmtCost(usd: number | null | undefined): string {
  if (usd === null || usd === undefined || !Number.isFinite(usd)) return '—'
  if (Math.abs(usd) < 0.005) return '$0.00'
  return `$${fmtNum(Math.abs(usd), 2)} ${usd > 0 ? 'lost' : 'saved'}`
}

/** "$12.4k" for a size; "$840" under a thousand. */
export function fmtNotional(usd: number): string {
  if (usd >= 1_000_000) return `$${(usd / 1_000_000).toFixed(2)}M`
  if (usd >= 1_000) return `$${(usd / 1_000).toFixed(1)}k`
  return `$${Math.round(usd)}`
}

/** "Bought" / "Sold", for the side the signal's order took. */
export function orderVerb(action: string): 'bought' | 'sold' {
  return action === 'BUY' || action === 'EXIT_SHORT' ? 'bought' : 'sold'
}

export interface ExecutionStep {
  label: string
  price: number
  /** Against the signal's price, positive = against us. */
  bps: number | null
}

/**
 * The Signal Log's line, in the order it happened: the signal's price, the
 * market when it reached us, the master's fill. Null when there is nothing
 * to compare (no price, no quote, no master fill).
 */
export function executionSteps(execution: TradeLogExecution | null, action: string): ExecutionStep[] | null {
  if (!execution || execution.signalPrice === null) return null
  const steps: ExecutionStep[] = [{ label: 'Signal', price: execution.signalPrice, bps: null }]
  if (execution.arrival) {
    steps.push({ label: 'Market on arrival', price: execution.arrival.mid, bps: execution.moveBeforeBps })
  }
  if (execution.master) {
    steps.push({ label: `Master ${orderVerb(action)}`, price: execution.master.price, bps: execution.master.slipSignalBps })
  }
  return steps.length > 1 ? steps : null
}

/** A price the way the Signal Log prints fills. */
export function fmtStepPrice(price: number): string {
  return `$${fmtFillPrice(price)}`
}

/**
 * A plain sentence for one account against the master: "4.0 bp worse than
 * the master", "about the same as the master". Null without a gap.
 */
export function gapWords(bps: number | null | undefined): string | null {
  if (bps === null || bps === undefined) return null
  if (Math.abs(bps) < SAME_BPS) return 'about the same as the master'
  return `${fmtBps(Math.abs(bps)).replace('+', '')} ${bps > 0 ? 'worse' : 'better'} than the master`
}

const DAY_MS = 86_400_000

/** UTC midnight of a "YYYY-MM-DD" day, in ms. */
function dayMs(day: string): number {
  return Date.parse(`${day.slice(0, 10)}T00:00:00Z`)
}

/** How many UTC days from `from` to `to`, both counted (at least 1). */
export function daySpan(from: string, to: string): number {
  const n = Math.round((dayMs(to) - dayMs(from)) / DAY_MS) + 1
  return Number.isFinite(n) && n > 0 ? n : 1
}

/** A day's place in the window, 0 for `from`. */
export function dayIndex(from: string, day: string): number {
  return Math.round((dayMs(day) - dayMs(from)) / DAY_MS)
}

/** The "YYYY-MM-DD" day `index` days after `from`. */
export function dayAt(from: string, index: number): string {
  return new Date(dayMs(from) + index * DAY_MS).toISOString().slice(0, 10)
}

/** An axis label for a duration: "0", "250 ms", "1.5 s". */
export function fmtAxisMs(ms: number): string {
  if (ms === 0) return '0'
  if (Math.abs(ms) < 1000) return `${Math.round(ms)} ms`
  return `${Number((ms / 1000).toFixed(2))} s`
}

/** An axis label for basis points: "0", "+2 bp", "−1.5 bp". */
export function fmtAxisBps(bps: number): string {
  if (bps === 0) return '0'
  return `${bps < 0 ? '−' : '+'}${Number(Math.abs(bps).toFixed(2))} bp`
}

/**
 * The Signal Log narrowed to one fill's signal: its venue, coin, UTC day and
 * account. The log has no page per row, so this is the closest open.
 */
export function signalLogLink(fill: { exchange: string; coin: string; at: string | null; account: string }): string {
  const q = new URLSearchParams({ exchange: fill.exchange, ticker: fill.coin })
  if (fill.at) {
    const day = fill.at.slice(0, 10)
    q.set('date', 'custom')
    q.set('from', day)
    q.set('to', day)
  }
  if (fill.account) q.set('account', fill.account)
  return `/admin/trade-logs?${q.toString()}`
}
