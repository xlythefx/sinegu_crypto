import { Coins } from 'lucide-react'
import { InsightCard, EmptyNote } from '../../insights/parts'
import { EXCHANGE_META } from '../../../exchanges/meta'
import { displaySymbol } from '../../../../lib/chart'
import { TONE_TEXT, fmtNotional, fmtUsdShort, slipTone, slipVs } from '../../../../lib/execution'
import type { ExecutionCoin } from '../../../../types/execution'
import type { ExchangeKind } from '../../../../types/exchanges'

const SHOWN = 8

/**
 * Which coins cost the most: the dollars lost against the alert's price per
 * coin, longest bar first, with the average percentage beside it, so a coin
 * that is expensive because it is traded a lot reads apart from one that is
 * expensive per trade.
 */
export default function CoinCostCard({ coins }: { coins: ExecutionCoin[] }) {
  const ranked = [...coins]
    .filter((c) => c.cost_signal_usd !== null)
    .sort((a, b) => (b.cost_signal_usd as number) - (a.cost_signal_usd as number))
  const shown = ranked.slice(0, SHOWN)
  const max = Math.max(0.01, ...shown.map((c) => Math.abs(c.cost_signal_usd as number)))

  return (
    <InsightCard icon={Coins} title="Which coins cost the most" subtitle="Money lost against the alert’s price, per coin">
      {shown.length === 0 ? (
        <EmptyNote>No fills in this view.</EmptyNote>
      ) : (
        <div className="flex flex-col gap-3">
          {shown.map((c) => {
            const usd = c.cost_signal_usd as number
            const venue = EXCHANGE_META[c.exchange as ExchangeKind]?.label ?? c.exchange
            return (
              <div key={`${c.exchange}-${c.coin}`}>
                <div className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="min-w-0 truncate">
                    <span className="font-semibold">{displaySymbol(c.coin)}</span>
                    <span className="text-muted"> · {venue}</span>
                  </span>
                  <span className="flex-none font-mono font-bold">
                    {fmtUsdShort(usd)} {usd >= 0 ? 'lost' : 'saved'}
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-pill bg-surface2">
                  <div
                    className={`h-full rounded-pill ${usd >= 0 ? 'bg-red' : 'bg-green'}`}
                    style={{ width: `${Math.max(2, (Math.abs(usd) / max) * 100)}%`, opacity: 0.85 }}
                  />
                </div>
                <div className="mt-1 text-[11.5px] text-muted">
                  <span className={TONE_TEXT[slipTone(c.slip_signal_bps)]}>{slipVs(c.slip_signal_bps, 'the alert')}</span> ·{' '}
                  {c.signals} signals · {fmtNotional(c.notional_usd)} traded
                </div>
              </div>
            )
          })}
          {ranked.length > SHOWN && (
            <p className="text-[11.5px] text-muted">{ranked.length - SHOWN} more coins on the Details tab.</p>
          )}
        </div>
      )}
    </InsightCard>
  )
}
