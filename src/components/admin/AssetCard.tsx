import type { ReactNode } from 'react'
import { Gauge, History, Pencil, ShieldAlert, Trash2, TrendingUpDown, UsersRound } from 'lucide-react'
import AssetLogo from './assets/AssetLogo'
import EntryPips from './assets/EntryPips'
import KilledAssetStrip from './assets/KilledAssetStrip'
import NotTradingTag from '../ui/NotTradingTag'
import PendingSizingStrip from './assets/PendingSizingStrip'
import { EXCHANGE_META, exchangeFromBroker } from '../exchanges/meta'
import { feedsLabel } from '../../lib/assetFeeds'
import { displaySymbol } from '../../lib/chart'
import { fmtMediumDate, fmtQty } from '../../lib/format'
import { isKilled, killSwitchArmedText } from '../../lib/killSwitch'
import { assetRowTrading } from '../../lib/coinTrading'
import { ladderShortText } from '../../lib/streakSizing'
import type { AdminAsset } from '../../types/admin'

interface AssetCardProps {
  asset: AdminAsset
  busy: boolean
  /** Enable / disable — also what "Turn back on" on a killed coin opens (the page words the confirm). */
  onToggle: (asset: AdminAsset) => void
  onEdit: (asset: AdminAsset) => void
  onDelete: (asset: AdminAsset) => void
  /** Opens this coin's change history. */
  onHistory: (asset: AdminAsset) => void
  /** A waiting size change was applied or dropped from the card. */
  onAssetChanged: (asset: AdminAsset) => void
  /** Venues the bot trades right now; null = unknown (the venue is not judged). */
  traded?: ReadonlySet<string> | null
}

const SIDE_TONE: Record<AdminAsset['side'], string> = {
  LONG: 'text-green border-[color-mix(in_srgb,var(--green)_35%,transparent)] bg-[color-mix(in_srgb,var(--green)_8%,transparent)]',
  SHORT:
    'text-red border-[color-mix(in_srgb,var(--red)_35%,transparent)] bg-[color-mix(in_srgb,var(--red)_8%,transparent)]',
  ALL: 'text-muted border-border bg-surface2',
}

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
const ICON_BTN_BASE = `inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-btn border border-border bg-surface2 text-muted transition-[border-color,color] duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`

/** One number with its caption and the unit that makes it mean something. */
function Metric({
  label,
  value,
  hint,
  accent = false,
}: {
  label: string
  value: string
  hint: ReactNode
  accent?: boolean
}) {
  return (
    <div
      className={`rounded-row border px-3 py-2.5 ${
        accent ? 'border-accent-line bg-accent-soft' : 'border-border bg-surface2'
      }`}
    >
      <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-faint">
        {label}
      </span>
      <p
        className={`mt-1 truncate font-mono text-[17px] font-extrabold leading-none ${
          accent ? 'text-accent' : 'text-text'
        }`}
        title={value}
      >
        {value}
      </p>
      <span className="mt-1.5 block text-[10.5px] leading-tight text-muted">{hint}</span>
    </div>
  )
}

/**
 * One tradable instrument, as a card.
 *
 * Replaced a 9-column table that only fit on a desktop and buried the two
 * numbers that actually get edited — base size and the stack cap — among
 * timestamps. Both are surfaced here with the unit they are measured in,
 * because "8,500.000" means nothing without "per 1,000 USDT of balance".
 */
export default function AssetCard({
  asset,
  busy,
  onToggle,
  onEdit,
  onDelete,
  onHistory,
  onAssetChanged,
  traded = null,
}: AssetCardProps) {
  // The exchange leads the subtitle and sits on the logo's corner: the same
  // coin is one card per venue, and they are otherwise identical.
  const exchange = exchangeFromBroker(asset.broker)
  const venue = exchange ? EXCHANGE_META[exchange].label : asset.broker?.trim() || 'No exchange'
  const killed = isKilled(asset)
  const feedsText = feedsLabel(asset.feeds)
  // "Not trading · why", at the top (the user, 2026-12-21): the faded card
  // and the small "Off" by the switch were easy to miss.
  const trading = assetRowTrading(asset, exchange, traded)

  return (
    <article
      className={`flex flex-col gap-3.5 rounded-card border bg-surface p-4 transition-[border-color,opacity] duration-150 hover:border-accent-line ${
        asset.enabled ? 'border-border' : 'border-hair opacity-80 hover:opacity-100'
      }`}
    >
      <header className="flex items-start gap-3">
        <AssetLogo
          ticker={asset.ticker}
          image={asset.asset_image}
          exchange={exchange}
          dimmed={!asset.enabled}
        />

        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onEdit(asset)}
            disabled={busy}
            className={`block max-w-full cursor-pointer truncate rounded-[4px] text-left font-mono text-[15px] font-extrabold tracking-[-0.01em] hover:text-accent disabled:cursor-not-allowed ${FOCUS}`}
            title={`Edit ${asset.ticker}`}
          >
            {displaySymbol(asset.ticker)}
          </button>
          <p className="mt-0.5 truncate text-[11.5px] text-muted">
            <span className={exchange ? 'font-semibold text-text' : ''}>{venue}</span>
            {asset.type && ` · ${asset.type}`}
          </p>
        </div>

        <span
          className={`flex-none rounded-pill border px-2.5 py-[3px] font-mono text-[10px] font-semibold tracking-[0.06em] ${SIDE_TONE[asset.side]}`}
          title={
            asset.side === 'ALL'
              ? 'Both directions allowed'
              : `${asset.side} entries only`
          }
        >
          {asset.side}
        </span>
      </header>

      {!trading.trading && <NotTradingTag verdict={trading} className="-mt-1 self-start" />}

      {/* Stopped by the kill switch — the first thing on the card, because
          nobody trades this coin until someone turns it back on. */}
      {killed && (
        <KilledAssetStrip asset={asset} onTurnBackOn={() => onToggle(asset)} busy={busy} />
      )}

      {/* A size change waiting for the main account's position to close —
          the tiles below are what the bot trades until then. */}
      {asset.pending_sizing && (
        <PendingSizingStrip asset={asset} onChanged={onAssetChanged} busy={busy} />
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <Metric
          label="Base size"
          value={fmtQty(asset.base_size)}
          hint="per 1,000 USDT"
          accent
        />
        {/*
          `max_increments` is a max position SIZE, not a count — the column name
          is inherited from the mother schema (whose migration comments it as
          "Max position size"). Labelling it "Max stack / entries per position"
          is what led to sizes being read as counts: LTCUSDT's 42 meant "3 stacks
          of 14", and the engine understood "42 entries", so the cap never fired.
          Show the raw size, and derive the entry count beside it.
        */}
        <Metric
          label="Max position size"
          value={fmtQty(asset.max_increments)}
          hint={
            <EntryPips
              entries={asset.base_size > 0 ? Math.max(1, Math.round(asset.max_increments / asset.base_size)) : null}
            />
          }
        />
      </div>

      {/* Streak sizing changes what the Base size tile above means after a
          losing or winning run, so the card says so where the size is read.
          The ladder itself is edited on the Streak Sizing Settings tab or in
          the form. L = losses in a row, W = wins in a row. */}
      {asset.streak_sizing_enabled && asset.streak_sizes.length > 0 && (
        <div
          className="-mt-1 flex min-w-0 items-center gap-2 rounded-row border border-accent-line bg-accent-soft px-3 py-2"
          title={`After losses (L) or wins (W) in a row, the next entry uses these sizes; otherwise Base size. ${ladderShortText(asset.streak_sizes)}`}
        >
          <TrendingUpDown size={13} className="flex-none text-accent" aria-hidden="true" />
          <span className="flex-none text-[11px] font-bold text-accent">Streak sizing on</span>
          <span className="min-w-0 truncate font-mono text-[11px] text-muted">
            {ladderShortText(asset.streak_sizes)}
          </span>
        </div>
      )}

      {/* The coin's own leverage, which replaces the alert's on every entry.
          Nothing is shown when it is not set: the alert's leverage applies. */}
      {asset.leverage !== null && (
        <p className="-mt-1 flex items-start gap-2 px-0.5 text-[11.5px] leading-[1.45] text-muted">
          <Gauge size={13} className="mt-px flex-none text-faint" aria-hidden="true" />
          <span>
            <b className="font-semibold text-text">{asset.leverage}× leverage</b> on every entry, whatever the alert
            asks for.
          </span>
        </p>
      )}

      {/* Who trades it (2026-12-10). Nothing is shown when everyone does. */}
      {feedsText && (
        <p className="-mt-1 flex items-start gap-2 px-0.5 text-[11.5px] leading-[1.45] text-muted">
          <UsersRound size={13} className="mt-px flex-none text-faint" aria-hidden="true" />
          <span>
            <b className="font-semibold text-text">{feedsText}.</b> Everyone else&rsquo;s entries on this coin are
            refused.
          </span>
        </p>
      )}

      {/* A kill switch that is set and counting (a tripped one is the strip above). */}
      {asset.kill_switch_losses !== null && !killed && (
        <p className="-mt-1 flex items-start gap-2 px-0.5 text-[11.5px] leading-[1.45] text-muted">
          <ShieldAlert size={13} className="mt-px flex-none text-faint" aria-hidden="true" />
          {killSwitchArmedText(asset.kill_switch_losses)}
        </p>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-hair pt-3">
        <button
          type="button"
          className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-pill bg-transparent pr-2 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`}
          onClick={() => onToggle(asset)}
          disabled={busy}
          aria-label={`${asset.enabled ? 'Disable' : 'Enable'} ${asset.ticker} on ${venue}`}
        >
          <span
            className={`relative inline-block h-5 w-9 flex-none rounded-pill border transition-[background,border-color] duration-150 ${
              asset.enabled
                ? 'border-accent bg-accent-soft'
                : 'border-border bg-surface2'
            }`}
          >
            <span
              className={`absolute left-0.5 top-0.5 h-[14px] w-[14px] rounded-full transition-[transform,background] duration-150 ${
                asset.enabled ? 'translate-x-4 bg-accent' : 'bg-muted'
              }`}
            />
          </span>
          <span
            className={`text-[12.5px] font-semibold ${
              asset.enabled ? 'text-green' : 'text-muted'
            }`}
          >
            {asset.enabled ? 'Trading' : 'Off'}
          </span>
        </button>

        <div className="flex flex-none gap-1.5">
          <button
            type="button"
            className={`${ICON_BTN_BASE} hover:border-accent hover:text-text`}
            onClick={() => onHistory(asset)}
            aria-label={`Change history of ${asset.ticker} on ${venue}`}
            title="Change history"
          >
            <History size={15} />
          </button>
          <button
            type="button"
            className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-btn border border-border bg-surface2 px-3.5 text-[12.5px] font-semibold text-text transition-[border-color] duration-150 hover:border-accent disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`}
            onClick={() => onEdit(asset)}
            disabled={busy}
            aria-label={`Edit ${asset.ticker} on ${venue}`}
          >
            <Pencil size={14} aria-hidden="true" />
            Edit
          </button>
          <button
            type="button"
            className={`${ICON_BTN_BASE} hover:border-red hover:text-red`}
            onClick={() => onDelete(asset)}
            disabled={busy}
            aria-label={`Delete ${asset.ticker} on ${venue}`}
            title="Delete asset"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <p className="text-[10.5px] leading-tight text-faint">
        {asset.updated_at ? `Updated ${fmtMediumDate(asset.updated_at)}` : 'Never updated'}
        {asset.created_at && ` · Created ${fmtMediumDate(asset.created_at)}`}
      </p>
    </article>
  )
}
