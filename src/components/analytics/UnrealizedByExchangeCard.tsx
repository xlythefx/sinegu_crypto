import { Building2, TrendingUp } from 'lucide-react'
import { fmtSignedMoney } from '../../lib/format'
import type { ExchangeStat } from '../../types/analytics'
import { EXCHANGE_META, EXCHANGE_ORDER } from '../exchanges/meta'
import CardHeader from './CardHeader'

interface UnrealizedByExchangeCardProps {
  byExchange: ExchangeStat[]
  totalUnrealized: number
  /** 'all', or the one exchange the page is narrowed to. */
  exchange?: string
}

/** "Unrealized P&L by Exchange" — open exposure per connected exchange.
 *
 * Driven by the payload's `by_exchange`, never by a hardcoded row: until
 * 2026-09-24 this card printed Binance's figure and a fixed "Soon" beside
 * Bybit AND MEXC, so a MEXC position had been invisible here since MEXC went
 * live. A venue is "Soon" only when `meta.ts` says it is not wired.
 *
 * With ONE exchange picked the payload holds that exchange alone, so the card
 * lists it alone: the others read "+$0.00" while they had open profit
 * (2026-12-29) — not asked is not zero. */
export default function UnrealizedByExchangeCard({
  byExchange,
  totalUnrealized,
  exchange = 'all',
}: UnrealizedByExchangeCardProps) {
  const figures = new Map(
    byExchange.map((e) => [e.exchange.toLowerCase(), e.unrealized]),
  )
  const one = EXCHANGE_ORDER.find((kind) => kind === exchange)
  const rows = (one ? [one] : EXCHANGE_ORDER).map((kind) => {
    const meta = EXCHANGE_META[kind]
    return {
      kind,
      label: meta.label,
      color: meta.color,
      // A wired venue with no open position is a real 0.00, not "Soon".
      unrealized: meta.available ? (figures.get(kind) ?? 0) : null,
    }
  })

  return (
    <section
      className="rounded-card p-card border border-border bg-surface"
      data-aos="fade-up"
      data-aos-delay="150"
    >
      <CardHeader icon={TrendingUp} title="Unrealized P&L by Exchange" subtitle={one ? `Open exposure on ${EXCHANGE_META[one].label} only, the exchange you picked` : 'Open exposure across all your connected exchanges'} />

      <div className="flex flex-col">
        {rows.map((row) => (
          <div
            className={`flex items-center justify-between py-2.5 px-0.5 border-b border-hair text-[13px] font-bold${
              row.unrealized === null ? ' opacity-45' : ''
            }`}
            key={row.kind}
          >
            <div className="flex items-center gap-[9px]">
              <span
                className="w-[26px] h-[26px] rounded-btn border bg-surface2 flex items-center justify-center flex-none"
                style={{ color: row.color, borderColor: `${row.color}55` }}
              >
                <Building2 size={14} />
              </span>
              {row.label}
            </div>
            {row.unrealized === null ? (
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-muted">
                Soon
              </span>
            ) : (
              <span
                className={`font-mono ${row.unrealized < 0 ? 'text-red' : 'text-green'}`}
              >
                {fmtSignedMoney(row.unrealized)}
              </span>
            )}
          </div>
        ))}
        <div className="flex items-center justify-between pt-3 pb-0.5 px-0.5 mt-1 border-t-2 border-accent-line text-[13.5px] font-extrabold">
          <span>Total Unrealized</span>
          <span
            className={`font-mono text-[15px] ${totalUnrealized < 0 ? 'text-red' : 'text-green'}`}
          >
            {fmtSignedMoney(totalUnrealized)}
          </span>
        </div>
      </div>
    </section>
  )
}
