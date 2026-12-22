import { CircleSlash } from 'lucide-react'
import { customerNotTradingInfo, notTradingInfo, onlyFeedsNote, type CoinTrading } from '../../lib/coinTrading'

const RED = 'border-[color-mix(in_srgb,var(--red)_40%,transparent)] bg-[color-mix(in_srgb,var(--red)_12%,transparent)] text-red'
const AMBER = 'border-accent-line bg-accent-soft text-accent'

/**
 * "Not trading" on a coin, with the reason in words and the full sentence on
 * hover (lib/coinTrading). Renders nothing for a coin that trades for
 * everyone; `showOnly` adds a quiet amber "Sub-master only" for a coin that
 * trades for some accounts only (Trading Assets, Strategies — never on one
 * person's page, where the verdict already accounts for them).
 */
export default function NotTradingTag({
  verdict,
  showOnly = false,
  compact = false,
  customer = false,
  className = '',
}: {
  verdict: CoinTrading | null
  showOnly?: boolean
  /** "Not trading" alone (the reason stays on hover), for a crowded row. */
  compact?: boolean
  /** The customer's own pages: their words (never "kill switch" or a feed). */
  customer?: boolean
  className?: string
}) {
  const info = customer ? customerNotTradingInfo(verdict) : notTradingInfo(verdict)
  if (info) {
    return (
      <span
        className={`inline-flex flex-none items-center gap-1 whitespace-nowrap rounded-pill border px-2 py-[2px] text-[10.5px] font-bold ${RED} ${className}`}
        title={info.sentence}
      >
        <CircleSlash size={11} aria-hidden="true" />
        {compact ? 'Not trading' : `Not trading · ${info.short}`}
        <span className="sr-only">. {info.sentence}</span>
      </span>
    )
  }
  const only = showOnly && !customer ? onlyFeedsNote(verdict) : null
  if (only) {
    return (
      <span
        className={`inline-flex flex-none items-center whitespace-nowrap rounded-pill border px-2 py-[2px] text-[10.5px] font-bold ${AMBER} ${className}`}
        title={`${only}: everyone else's new trades on this coin are refused.`}
      >
        {only}
      </span>
    )
  }
  return null
}
