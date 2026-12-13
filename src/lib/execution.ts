/**
 * Pure helpers for Admin → Execution quality and the Signal Log's execution
 * line (2026-12-13). Slippage is in basis points (1 bp = 0.01 %), positive =
 * worse for us: paid more on a buy, received less on a sale. The API does
 * the measuring (ExecutionQuality); this file only words it.
 */

import { fmtNum, fmtShortDate } from './format'
import { fmtFillPrice } from './feedCompare'
import type { ExecutionPlace, ExecutionSplit, ExecutionSummary, TradeLogExecution } from '../types/execution'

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

// --- The Overview tab (2026-12-13): the same figures in plain words ------

/** Basis points as an unsigned percentage: 15.2 → "0.15%". */
export function fmtPctOfBps(bps: number, dp = 2): string {
  return `${(Math.abs(bps) / 100).toFixed(dp)}%`
}

/**
 * A price difference in words, the way the weekly Telegram note says it:
 * "0.15% worse", "0.02% better", "about the same" (under SAME_BPS).
 */
export function slipWords(bps: number | null | undefined): string {
  if (bps === null || bps === undefined || !Number.isFinite(bps)) return 'not measured'
  if (Math.abs(bps) < SAME_BPS) return 'about the same'
  return `${fmtPctOfBps(bps)} ${bps > 0 ? 'worse' : 'better'}`
}

/**
 * A comparison in words: "0.15% worse than the alert", "about the same as
 * the master". `what` names the yardstick ("the alert", "the master").
 */
export function slipVs(bps: number | null | undefined, what: string): string {
  const words = slipWords(bps)
  if (words === 'not measured') return `not measured against ${what}`
  return `${words} ${words === 'about the same' ? 'as' : 'than'} ${what}`
}

/** An axis label in percent from basis points: "0", "+0.1%", "−0.05%". */
export function fmtAxisPctOfBps(bps: number): string {
  if (bps === 0) return '0'
  return `${bps < 0 ? '−' : '+'}${Number((Math.abs(bps) / 100).toFixed(3))}%`
}

/** Dollars, unsigned and short: "$522", "$12.40", "$3.40M". */
export function fmtUsdShort(usd: number): string {
  const v = Math.abs(usd)
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`
  if (v >= 10_000) return `$${(v / 1_000).toFixed(1)}k`
  return `$${fmtNum(v, v >= 100 ? 0 : 2)}`
}

/** An axis label in dollars: "0", "$50", "$1.5k". */
export function fmtAxisUsd(usd: number): string {
  if (usd === 0) return '0'
  const sign = usd < 0 ? '−' : ''
  const v = Math.abs(usd)
  return v >= 1000 ? `${sign}$${Number((v / 1000).toFixed(1))}k` : `${sign}$${Number(v.toFixed(2))}`
}

export type JourneyKey = 'fired' | 'arrived' | 'first_order' | 'last_order' | 'fill' | 'last_fill'

export interface JourneyStop {
  key: JourneyKey
  label: string
  /** ms after the signal reached us; the alert fires BEFORE that (negative). */
  ms: number
}

/**
 * A typical signal from the alert to the last fill, from the page's medians:
 * the alert fired (when TradingView says when), it reached us, the first and
 * last orders left (engine times, 13 Dec 2026 on), a typical account filled,
 * the last account filled. Unknown stops are left out; sorted by time.
 */
export function journeyStops(s: ExecutionSummary): JourneyStop[] {
  const stops: JourneyStop[] = []
  if (s.transit_ms !== null && s.transit_ms > 0) stops.push({ key: 'fired', label: 'TradingView sends the alert', ms: -s.transit_ms })
  stops.push({ key: 'arrived', label: 'The alert reaches us', ms: 0 })
  const firstOrder = s.first_order_ms ?? null
  const lastOrder = s.last_order_ms ?? null
  if (firstOrder !== null) stops.push({ key: 'first_order', label: 'The first order leaves', ms: firstOrder })
  if (lastOrder !== null && firstOrder !== null && lastOrder > firstOrder) {
    stops.push({ key: 'last_order', label: 'The last order leaves', ms: lastOrder })
  }
  if (s.first_fill_ms !== null) stops.push({ key: 'fill', label: 'A typical account is filled', ms: s.first_fill_ms })
  if (s.last_fill_ms !== null && (s.first_fill_ms === null || s.last_fill_ms > s.first_fill_ms)) {
    stops.push({ key: 'last_fill', label: 'The last account is filled', ms: s.last_fill_ms })
  }
  return stops.sort((a, b) => a.ms - b.ms)
}

/** What happens in the stretch that ENDS at a stop. */
export const JOURNEY_STRETCH: Record<JourneyKey, string> = {
  fired: '',
  arrived: 'On its way from TradingView',
  first_order: 'The bot prepares the orders',
  last_order: 'Orders leave, one per account',
  fill: 'Binance fills the orders',
  last_fill: 'The last accounts are filled',
}

/**
 * One sentence for the price split: "Of the 0.15% against the alert's price,
 * 0.10% had already happened before the alert reached us, and 0.05% was our
 * own part." Null when nothing has both yardsticks yet.
 */
export function splitSentence(split: ExecutionSplit | undefined): string | null {
  if (!split || split.fills === 0 || split.total_bps === null || split.before_bps === null || split.ours_bps === null) {
    return null
  }
  if (Math.abs(split.total_bps) < SAME_BPS) {
    return 'On these fills the price came out about the same as the alert’s.'
  }
  const part = (bps: number) => (Math.abs(bps) < SAME_BPS ? 'next to nothing' : `${fmtPctOfBps(bps)}${bps < 0 ? ' in our favour' : ''}`)
  return (
    `Of the ${slipWords(split.total_bps)} against the alert’s price, ${part(split.before_bps)} had already ` +
    `happened before the alert reached us, and ${part(split.ours_bps)} was our own part.`
  )
}

/**
 * Whether being later in line costs more: the first place against the last
 * one with enough fills (at least 3), against the alert's price. Null when
 * there is only one place.
 */
export function placeSentence(places: ExecutionPlace[]): string | null {
  const usable = places.filter((p) => p.fills >= 3 && p.slip_signal_bps !== null)
  if (usable.length < 2) return null
  const first = usable[0]
  const last = usable[usable.length - 1]
  const diff = (last.slip_signal_bps as number) - (first.slip_signal_bps as number)
  const who = last.place >= 6 ? 'Accounts 6th in line or later' : `The ${last.label} account in line`
  if (Math.abs(diff) < SAME_BPS) return `${who} paid about the same as the first one.`
  return `${who} paid ${fmtPctOfBps(diff)} ${diff > 0 ? 'more' : 'less'} than the first one, against the alert’s price.`
}

/** "Dec 7 – Dec 13", or one date when the week is one day. */
export function weekRangeLabel(from: string, to: string): string {
  return from === to ? fmtShortDate(from) : `${fmtShortDate(from)} – ${fmtShortDate(to)}`
}
