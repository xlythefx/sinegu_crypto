import { CircleSlash } from 'lucide-react'
import { coinKey, displaySymbol } from '../../lib/chart'
import { coinVerdict, notTradingInfo, type CoinTradingStatus } from '../../lib/coinTrading'

/**
 * "Not trading now" — the coins in this view that will take no NEW trade
 * for this person, each with the reason (the user, 2026-12-21). Their past
 * trades stay in every figure; this only says the history will not grow.
 * Nothing renders when every coin in view still trades.
 */
export default function CoinsNotTradingStrip({
  symbols,
  status,
}: {
  /** The coins this view has trades on (the API's `available_symbols`). */
  symbols: string[]
  status: CoinTradingStatus
}) {
  const seen = new Set<string>()
  const stopped = symbols.flatMap((symbol) => {
    const key = coinKey(symbol)
    if (seen.has(key)) return []
    seen.add(key)
    const info = notTradingInfo(coinVerdict(status, symbol))
    return info ? [{ key, name: displaySymbol(symbol), ...info }] : []
  })
  if (stopped.length === 0) return null

  return (
    <section
      className="rounded-card border border-[color-mix(in_srgb,var(--red)_35%,transparent)] bg-[color-mix(in_srgb,var(--red)_6%,transparent)] px-4 py-3"
      aria-label="Coins not trading now"
    >
      <p className="flex items-center gap-2 text-[13px] font-bold text-text">
        <CircleSlash size={14} className="flex-none text-red" aria-hidden="true" />
        Not trading now: {stopped.length === 1 ? '1 coin' : `${stopped.length} coins`}
      </p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {stopped.map((c) => (
          <li key={c.key} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[12.5px] leading-[1.45]">
            <span className="font-mono font-extrabold text-text">{c.name}</span>
            <span className="font-bold text-red">{c.short}</span>
            <span className="min-w-0 basis-full text-muted sm:basis-auto">{c.sentence}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11.5px] text-faint">
        Their past trades still count in every figure below.
        {stopped.some((c) => c.state !== 'venue_off') &&
          (stopped.some((c) => c.state === 'venue_off')
            ? ' Open positions still close, except on an exchange the bot is not trading.'
            : ' Open positions on them still close.')}
      </p>
    </section>
  )
}
