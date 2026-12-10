import { Check, Power } from 'lucide-react'
import EditorSection from './EditorSection'
import { FEED_CHOICES, feedsLabel, feedsValue, SIGNAL_FEEDS, type SignalFeed } from '../../../../lib/assetFeeds'
import { fmtDateTime } from '../../../../lib/format'
import { isKilled } from '../../../../lib/killSwitch'
import type { AssetDraft } from '../../../../lib/assetDraft'
import type { AdminAsset } from '../../../../types/admin'

interface TradingSectionProps {
  draft: AssetDraft
  update: (patch: Partial<AssetDraft>) => void
  asset: AdminAsset | null
}

/**
 * "Who trades it" (2026-12-10): which signal feeds may open trades on the
 * coin — e.g. DEXE for the sub-master only. Ticks, not a single choice: any
 * mix is allowed, and all three is "everyone" (what every coin had before).
 */
function WhoTradesIt({
  feeds,
  onChange,
  dimmed,
}: {
  feeds: SignalFeed[]
  onChange: (feeds: SignalFeed[]) => void
  dimmed: boolean
}) {
  const toggle = (feed: SignalFeed) =>
    onChange(
      feeds.includes(feed)
        ? feeds.filter((f) => f !== feed)
        : SIGNAL_FEEDS.filter((f) => f === feed || feeds.includes(f)),
    )
  const label = feedsLabel(feedsValue(feeds))

  return (
    <div className={`flex flex-col gap-2.5 transition-opacity duration-150 ${dimmed ? 'opacity-60' : ''}`}>
      <div>
        <p id="asset-feeds-label" className="text-[13px] font-bold">
          Who trades it
        </p>
        <p className="text-[12px] leading-[1.45] text-faint">
          Only the ticked accounts open trades on this coin. Everyone can still close what they hold.
        </p>
      </div>
      <div role="group" aria-labelledby="asset-feeds-label" className="grid grid-cols-1 gap-2 min-[440px]:grid-cols-3">
        {FEED_CHOICES.map((c) => {
          const ticked = feeds.includes(c.feed)
          return (
            <button
              key={c.feed}
              type="button"
              role="checkbox"
              aria-checked={ticked}
              onClick={() => toggle(c.feed)}
              className={`flex min-h-12 min-w-0 cursor-pointer items-center gap-2.5 rounded-field border px-3 py-2 text-left font-body transition-[border-color,background,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                ticked
                  ? 'border-accent bg-accent-soft text-text'
                  : 'border-border bg-surface2 text-muted hover:border-accent hover:text-text'
              }`}
            >
              <span
                className={`inline-flex h-[18px] w-[18px] flex-none items-center justify-center rounded-[5px] border transition-[background,border-color] duration-150 ${
                  ticked ? 'border-accent bg-accent text-on-accent' : 'border-border bg-surface'
                }`}
                aria-hidden="true"
              >
                {ticked && <Check size={12} strokeWidth={3} />}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-bold">{c.label}</span>
                <span className="block truncate text-[10.5px] font-medium text-faint">{c.hint}</span>
              </span>
            </button>
          )
        })}
      </div>
      {feeds.length === 0 ? (
        <p className="text-[12px] leading-[1.45] text-red" role="alert">
          Tick at least one. To stop everyone, switch trading off instead.
        </p>
      ) : (
        label && (
          <p className="text-[12px] leading-[1.45] text-muted">
            <b className="font-semibold text-text">{label}.</b> Everyone else&rsquo;s entry signals for this coin are
            refused.
          </p>
        )
      )}
    </div>
  )
}

/** Section 3 — whether the bot may open trades on this coin at all, and for whom. */
export default function TradingSection({ draft, update, asset }: TradingSectionProps) {
  const killed = asset !== null && isKilled(asset)
  const on = draft.enabled

  return (
    <EditorSection
      id="asset-trading"
      Icon={Power}
      title="Trading"
      description="Off stops new entries on this coin. Open positions still close on their exit signal."
    >
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => update({ enabled: !on })}
        className={`flex min-h-14 w-full cursor-pointer items-center gap-3.5 rounded-row border px-4 py-3 text-left transition-[border-color,background] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
          on ? 'border-accent-line bg-accent-soft' : 'border-border bg-surface2 hover:border-accent'
        }`}
      >
        <span
          className={`relative inline-block h-6 w-11 flex-none rounded-pill border transition-[background,border-color] duration-150 ${
            on ? 'border-accent bg-accent' : 'border-border bg-surface'
          }`}
          aria-hidden="true"
        >
          <span
            className={`absolute top-[3px] left-[3px] h-4 w-4 rounded-full transition-transform duration-150 ${
              on ? 'translate-x-5 bg-on-accent' : 'bg-muted'
            }`}
          />
        </span>
        <span className="min-w-0">
          <span className={`block text-[14px] font-bold ${on ? 'text-green' : 'text-muted'}`}>
            {on ? 'Trading on' : 'Trading off'}
          </span>
          <span className="block text-[12px] leading-[1.45] text-faint">
            {on ? 'Signals for this coin open trades.' : 'Entry signals for this coin are refused.'}
          </span>
        </span>
      </button>

      <WhoTradesIt
        feeds={draft.feeds}
        onChange={(feeds) => update({ feeds })}
        dimmed={!on}
      />

      {/* Switching a killed coin on is the "turn back on". */}
      {killed && (
        <p className="rounded-row border border-[color-mix(in_srgb,var(--red)_35%,transparent)] bg-[color-mix(in_srgb,var(--red)_8%,transparent)] px-3.5 py-2.5 text-[12.5px] leading-[1.55] text-red">
          Switched off by the kill switch{asset?.killed_at ? ` on ${fmtDateTime(asset.killed_at)}` : ''}.{' '}
          {on ? 'Saving' : 'Switching it on'} turns it back on, and the master&rsquo;s losses are counted again from
          then.
        </p>
      )}
    </EditorSection>
  )
}
