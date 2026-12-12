import { ChevronDown, Info } from 'lucide-react'
import AssetLogo from '../../assets/AssetLogo'
import { EXCHANGE_META } from '../../../exchanges/meta'
import { Pill } from '../../../ui/Pill'
import { displaySymbol } from '../../../../lib/chart'
import { fmtDateTimeUtc, fmtMediumDate } from '../../../../lib/format'
import { coinCount, coinLastClosed, fmtSize } from '../../../../lib/strategySizing'
import type { SizingCoin, SizingScope, StrategySizingData } from '../../../../types/strategySizing'
import { agoUtc, coinParts } from './sizingShared'

/**
 * The coin the tab is about, as its header: a big "change coin" button that
 * opens the picker, then the size now, its closes in this view and the last
 * one. Readable from the coin list alone, so it shows while the coin loads;
 * the waiting change and the note on old sizes come with the coin's data.
 */
export default function SizingCoinHeader({
  coin,
  who,
  data,
  onOpen,
}: {
  coin: SizingCoin
  who: SizingScope
  /** The coin's sizing, once loaded. */
  data: StrategySizingData | null
  onOpen: () => void
}) {
  const [base, quote] = coinParts(coin.ticker)
  const removed = coin.base_size === null
  const n = coinCount(coin, who)
  const pending = data?.asset?.pending ?? null

  return (
    <section className="flex flex-col gap-3 rounded-card border border-border bg-surface p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <button
          type="button"
          onClick={onOpen}
          aria-haspopup="dialog"
          aria-label={`Coin: ${displaySymbol(coin.ticker)} on ${EXCHANGE_META[coin.exchange].label}. Change coin`}
          className="group flex min-h-[60px] w-full min-w-0 cursor-pointer items-center gap-3 rounded-row border border-border bg-surface2 px-3 py-2.5 text-left transition-[border-color,box-shadow] duration-150 hover:border-accent-line focus-visible:border-accent focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_16%,transparent)] focus-visible:outline-none sm:w-auto sm:min-w-[320px]"
        >
          <AssetLogo ticker={coin.ticker} image={coin.asset_image} exchange={coin.exchange} dimmed={removed || coin.enabled === false} />
          <span className="min-w-0 flex-1">
            <span className="block font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-muted">
              Coin · {EXCHANGE_META[coin.exchange].label}
            </span>
            <span className="block truncate font-display text-[18px] font-extrabold leading-tight tracking-[-0.01em] text-text">
              {base}
              <span className="text-[13px] font-semibold text-muted">{quote}</span>
            </span>
          </span>
          <span className="flex flex-none items-center gap-1 rounded-pill border border-accent-line bg-accent-soft px-3 py-1.5 text-[12px] font-bold text-accent transition-colors group-hover:bg-accent group-hover:text-on-accent">
            Change
            <ChevronDown size={14} aria-hidden="true" />
          </span>
        </button>

        <dl className="grid grid-cols-3 gap-x-6 gap-y-1 max-sm:w-full">
          <Fact label="Size now" value={removed ? '—' : fmtSize(coin.base_size)} sub={removed ? 'removed' : `max ${fmtSize(coin.max_size)}`} />
          <Fact label="Closes" value={n.toLocaleString()} sub={who === 'master' ? 'master account' : 'everyone'} />
          <Fact label="Last close" value={n > 0 ? agoUtc(coinLastClosed(coin, who)) : '—'} sub="UTC" />
        </dl>

        {(coin.enabled === false || pending) && (
          <div className="flex flex-wrap items-center gap-2">
            {coin.enabled === false && <Pill tone="red">Switched off</Pill>}
            {pending && (
              <span className="text-[12.5px] font-semibold text-accent">
                Waiting to go live when the open position closes: size {fmtSize(pending.base_size)}
                {pending.max_size !== null && ` · max ${fmtSize(pending.max_size)}`}
              </span>
            )}
          </div>
        )}
      </div>

      {data?.history_since && (
        <p className="flex items-start gap-1.5 border-t border-hair pt-2.5 text-[12px] leading-relaxed text-muted">
          <Info size={13} className="mt-[3px] flex-none" aria-hidden="true" />
          <span>
            Size changes before {fmtMediumDate(data.history_since)} were not recorded yet, so they are worked out
            from the Signal Log and marked ≈ (dated by the first entry at the new size).
            {data.signal_log_since &&
              ` ${displaySymbol(data.ticker)}’s first signal in the Signal Log: ${fmtDateTimeUtc(data.signal_log_since)} UTC.`}
          </span>
        </p>
      )}
    </section>
  )
}

function Fact({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="min-w-0">
      <dt className="font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-muted">{label}</dt>
      <dd className="mt-0.5 truncate font-mono text-[16px] font-bold leading-tight text-text">{value}</dd>
      <dd className="truncate text-[11.5px] text-muted">{sub}</dd>
    </div>
  )
}
