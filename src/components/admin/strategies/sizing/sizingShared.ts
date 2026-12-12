import { displaySymbol } from '../../../../lib/chart'
import { fmtAgo, fmtDateTimeUtc } from '../../../../lib/format'
import { atMs, fmtSize } from '../../../../lib/strategySizing'
import type { SizingChange, SizingCoin } from '../../../../types/strategySizing'

/** The "what if" line's colour, the theme's teal (light and dark). */
export const WHAT_IF_COLOR = 'var(--teal)'

/** The label's hover text: who, when, and how sure the time is. */
export function changeTitle(c: SizingChange): string {
  const max = c.max_from !== c.max_to ? ` · max ${fmtSize(c.max_from)} → ${fmtSize(c.max_to)}` : ''
  const who = c.by ? ` by ${c.by}` : ''
  if (c.source === 'signal_log') {
    return `Size ${fmtSize(c.base_from)} → ${fmtSize(c.base_to)}${max}. Before the change history began: the first entry at the new size was ${fmtDateTimeUtc(c.at)} UTC${c.after ? `, the last at the old size ${fmtDateTimeUtc(c.after)} UTC` : ''}.`
  }
  return `Size ${fmtSize(c.base_from)} → ${fmtSize(c.base_to)}${max}${who}, live ${fmtDateTimeUtc(c.at)} UTC${c.applied_after_close ? ' (saved while a position was open, live when it closed)' : ''}.`
}

export const coinValue = (c: Pick<SizingCoin, 'exchange' | 'ticker'>) => `${c.exchange}:${c.ticker}`

/** "1 d ago" for a stored UTC 'YYYY-MM-DD HH:MM:SS'. */
export const agoUtc = (at: string | null) => (at ? fmtAgo(new Date(atMs(at)).toISOString()) : 'never')

/** "RENDER" and "/USDT", so the coin reads first and the quote stays quiet. */
export function coinParts(ticker: string): [string, string] {
  const [base, quote] = displaySymbol(ticker).split('/')
  return [base || ticker, quote ? `/${quote}` : '']
}

/** Remembered per device: once opened, the "new" dot on the button goes. */
export const GUIDE_SEEN_KEY = 'pixel-alpha.sizing-guide-seen'

export const GUIDE_STEPS = ['line', 'changes', 'whatif', 'cards'] as const
export type GuideStep = (typeof GUIDE_STEPS)[number]
