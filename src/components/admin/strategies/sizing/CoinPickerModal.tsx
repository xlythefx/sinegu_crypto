import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Coins, Search, X } from 'lucide-react'
import AssetLogo from '../../assets/AssetLogo'
import ExchangeLogo from '../../../exchanges/ExchangeLogo'
import { EXCHANGE_META } from '../../../exchanges/meta'
import { Pill } from '../../../ui/Pill'
import { Segmented } from '../../../ui/filters'
import { useDialogFocus } from '../../../../hooks/useDialogFocus'
import { coinCount, coinLastClosed, fmtSize, rankCoins } from '../../../../lib/strategySizing'
import type { ExchangeKind } from '../../../../types/exchanges'
import type { SizingCoin, SizingScope } from '../../../../types/strategySizing'
import { agoUtc, coinParts, coinValue } from './sizingShared'

interface CoinPickerModalProps {
  open: boolean
  coins: SizingCoin[]
  /** Whose closes the counts are: the view the page is on. */
  who: SizingScope
  /** The open coin, "binance:RENDERUSDT". */
  value: string
  onPick: (value: string) => void
  onClose: () => void
}

const TILE_SELECTOR = '[data-coin-tile]'

/**
 * Strategies → Sizing's coin picker (2026-12-12, it was a native select): a
 * search, the exchanges as chips, and every coin as a tile with its logo,
 * closes in the view on screen, the last close and its size now. Coins with
 * no close in the view sit folded at the bottom of each exchange, still
 * pickable. A bottom sheet on a phone. Arrow keys move between tiles.
 */
export default function CoinPickerModal({ open, coins, who, value, onPick, onClose }: CoinPickerModalProps) {
  const panelRef = useDialogFocus<HTMLDivElement>(open)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [exchange, setExchange] = useState<ExchangeKind | 'all'>('all')
  const [showQuiet, setShowQuiet] = useState(false)

  // A fresh start each time it opens. On a mouse-and-keyboard screen the
  // search takes focus (a phone would pop its keyboard over the list).
  useEffect(() => {
    if (!open) return
    setQuery('')
    setExchange('all')
    setShowQuiet(false)
    if (!window.matchMedia?.('(pointer: coarse)').matches) inputRef.current?.focus({ preventScroll: true })
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const groups = useMemo(() => rankCoins(coins, who, query, exchange), [coins, who, query, exchange])
  const exchanges = useMemo(() => rankCoins(coins, who), [coins, who])
  const searching = query.trim() !== ''
  const matches = groups.reduce((n, g) => n + g.active.length + g.quiet.length, 0)
  const quietTotal = groups.reduce((n, g) => n + g.quiet.length, 0)
  // A search shows every match, and so does a view where nothing has closes
  // (an exchange whose coins are all quiet); otherwise they wait behind a tap.
  const quietOpen = showQuiet || searching || groups.every((g) => g.active.length === 0)

  if (!open) return null

  const pick = (c: SizingCoin) => {
    onPick(coinValue(c))
    onClose()
  }
  const first = groups[0]?.active[0] ?? (quietOpen ? groups[0]?.quiet[0] : undefined)

  const tiles = () => Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>(TILE_SELECTOR) ?? [])
  const onInputKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      tiles()[0]?.focus()
    } else if (e.key === 'Enter' && first) {
      e.preventDefault()
      pick(first)
    }
  }
  const onListKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const all = tiles()
    const at = all.indexOf(document.activeElement as HTMLButtonElement)
    if (at === -1) return
    const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    if (move !== undefined) {
      e.preventDefault()
      const next = at + move
      if (next < 0) inputRef.current?.focus()
      else all[Math.min(next, all.length - 1)]?.focus()
    } else if (e.key === 'Home') {
      e.preventDefault()
      all[0]?.focus()
    } else if (e.key === 'End') {
      e.preventDefault()
      all[all.length - 1]?.focus()
    }
  }

  const whoText = who === 'master' ? 'the master account' : 'everyone (real money)'

  // Portaled: the tab's cards animate with transforms, which would trap a
  // position: fixed overlay inside them.
  return createPortal(
    <div
      className="fixed inset-0 z-[1000] flex items-end justify-center bg-[rgba(0,0,0,0.55)] backdrop-blur-[3px] animate-[fadeup_0.2s_ease_both] sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="coin-picker-title"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="flex max-h-[88vh] w-full flex-col rounded-t-[20px] border border-border bg-surface shadow-[0_30px_80px_rgba(0,0,0,0.35)] outline-none animate-[fadeup_0.25s_cubic-bezier(0.2,0.7,0.2,1)_both] sm:max-h-[min(86vh,780px)] sm:max-w-[720px] sm:rounded-[20px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* A grab bar says "this is a sheet" on a phone. */}
        <span className="mx-auto mt-2.5 block h-1 w-10 rounded-full bg-border sm:hidden" aria-hidden="true" />

        <div className="flex items-start gap-3 px-5 pb-3 pt-4 sm:px-6 sm:pt-5">
          <span className="grid h-9 w-9 flex-none place-items-center rounded-[11px] border border-accent-line bg-accent-soft text-accent">
            <Coins size={17} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="coin-picker-title" className="font-display text-[18px] font-extrabold tracking-[-0.01em]">
              Pick a coin
            </h2>
            <p className="mt-0.5 text-[12.5px] text-muted">Closes counted for {whoText}.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-10 w-10 flex-none cursor-pointer place-items-center rounded-btn border border-border text-muted transition-colors duration-150 hover:border-accent-line hover:text-text"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex flex-col gap-2.5 border-b border-hair px-5 pb-3.5 sm:px-6">
          <label className="relative block">
            <span className="sr-only">Search coins</span>
            <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onInputKey}
              placeholder="Search coins: LTC, RENDER…"
              autoComplete="off"
              spellCheck={false}
              className="h-11 w-full rounded-field border border-border bg-surface2 pl-10 pr-10 text-[14px] text-text outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-muted hover:border-accent-line focus:border-accent focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_16%,transparent)] [&::-webkit-search-cancel-button]:hidden"
            />
            {searching && (
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  inputRef.current?.focus()
                }}
                className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 cursor-pointer place-items-center rounded-btn text-muted hover:text-text"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </label>
          {exchanges.length > 1 && (
            <Segmented
              size="sm"
              value={exchange}
              onChange={setExchange}
              ariaLabel="Exchange"
              options={[
                { value: 'all', label: 'All exchanges' },
                ...exchanges.map((g) => ({
                  value: g.exchange,
                  label: `${EXCHANGE_META[g.exchange].label} · ${g.active.length + g.quiet.length}`,
                })),
              ]}
            />
          )}
        </div>

        <div ref={listRef} onKeyDown={onListKey} className="flex min-h-[200px] flex-col gap-5 overflow-y-auto px-5 py-4 sm:px-6">
          {matches === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <Search size={20} className="text-muted" aria-hidden="true" />
              <p className="text-[14px] font-semibold text-text">No coin matches “{query.trim()}”.</p>
              <p className="text-[12.5px] text-muted">Search by the coin’s ticker, like LTC or RENDER.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  setExchange('all')
                  inputRef.current?.focus()
                }}
                className="mt-1 cursor-pointer rounded-pill border border-accent-line bg-accent-soft px-4 py-2 text-[12.5px] font-bold text-accent transition-colors hover:bg-accent hover:text-on-accent"
              >
                Show every coin
              </button>
            </div>
          ) : (
            groups.map((g) => g.active.length === 0 && !quietOpen ? null : (
              <section key={g.exchange} aria-labelledby={`coin-group-${g.exchange}`} className="flex flex-col gap-2">
                <h3
                  id={`coin-group-${g.exchange}`}
                  className="flex items-center gap-2 font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-muted"
                >
                  <ExchangeLogo kind={g.exchange} size={16} />
                  {EXCHANGE_META[g.exchange].label}
                  <span className="text-faint">· {g.active.length + g.quiet.length}</span>
                </h3>
                {g.active.length > 0 && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {g.active.map((c) => (
                      <CoinTile key={coinValue(c)} coin={c} who={who} selected={coinValue(c) === value} onPick={pick} />
                    ))}
                  </div>
                )}
                {g.quiet.length > 0 && quietOpen && (
                  <>
                    {g.active.length > 0 && (
                      <span className="mt-1 text-[11.5px] text-muted">No closes in this view yet:</span>
                    )}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {g.quiet.map((c) => (
                        <CoinTile key={coinValue(c)} coin={c} who={who} selected={coinValue(c) === value} onPick={pick} />
                      ))}
                    </div>
                  </>
                )}
              </section>
            ))
          )}
          {!quietOpen && quietTotal > 0 && matches > 0 && (
            <button
              type="button"
              onClick={() => setShowQuiet(true)}
              className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-row border border-dashed border-border text-[12.5px] font-semibold text-muted transition-colors hover:border-accent-line hover:text-text"
            >
              <ChevronDown size={14} aria-hidden="true" />
              Show {quietTotal} {quietTotal === 1 ? 'coin' : 'coins'} with no closes in this view
            </button>
          )}
        </div>

        <div className="hidden items-center justify-between gap-3 border-t border-hair px-6 py-3 font-mono text-[11px] text-muted sm:flex">
          <span>
            <Kbd>↑</Kbd> <Kbd>↓</Kbd> move · <Kbd>Enter</Kbd> open · <Kbd>Esc</Kbd> close
          </span>
          <span>
            {matches} {matches === 1 ? 'coin' : 'coins'}
          </span>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function Kbd({ children }: { children: string }) {
  return (
    <kbd className="rounded-[5px] border border-border bg-surface2 px-1.5 py-px font-mono text-[10.5px] text-text">{children}</kbd>
  )
}

/** One coin: logo, name, its closes in the view, the last close, the size now. */
function CoinTile({
  coin,
  who,
  selected,
  onPick,
}: {
  coin: SizingCoin
  who: SizingScope
  selected: boolean
  onPick: (c: SizingCoin) => void
}) {
  const [base, quote] = coinParts(coin.ticker)
  const n = coinCount(coin, who)
  const last = coinLastClosed(coin, who)
  const removed = coin.base_size === null
  const off = coin.enabled === false
  // A coin only some feeds may open: say which, since the master may not trade it.
  const feedOnly =
    coin.feeds && !coin.feeds.includes('main')
      ? coin.feeds.length === 1 && coin.feeds[0] === 'submaster'
        ? 'Sub-master only'
        : 'Not on main feed'
      : null

  return (
    <button
      type="button"
      data-coin-tile=""
      onClick={() => onPick(coin)}
      aria-current={selected ? 'true' : undefined}
      className={`flex min-h-[64px] w-full cursor-pointer items-center gap-3 rounded-row border px-3 py-2.5 text-left transition-[border-color,background-color] duration-150 focus-visible:border-accent focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_16%,transparent)] focus-visible:outline-none ${
        selected ? 'border-accent bg-accent-soft' : 'border-border bg-surface2 hover:border-accent-line'
      }`}
    >
      <AssetLogo ticker={coin.ticker} image={coin.asset_image} exchange={coin.exchange} dimmed={removed || off} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span className="font-display text-[15px] font-extrabold leading-tight text-text">
            {base}
            <span className="text-[12px] font-semibold text-muted">{quote}</span>
          </span>
          {removed && <Pill tone="muted" size="xs">Removed</Pill>}
          {off && <Pill tone="red" size="xs">Off</Pill>}
          {feedOnly && <Pill tone="accent" size="xs">{feedOnly}</Pill>}
        </span>
        <span className="mt-0.5 block truncate font-mono text-[11.5px] text-muted">
          {n > 0 ? `${n.toLocaleString()} ${n === 1 ? 'close' : 'closes'} · last ${agoUtc(last)}` : 'No closes yet'}
        </span>
      </span>
      {!removed && (
        <span className="flex-none text-right">
          <span className="block font-mono text-[10px] uppercase tracking-[0.06em] text-muted">Size</span>
          <span className="block font-mono text-[13px] font-bold text-text">{fmtSize(coin.base_size)}</span>
        </span>
      )}
      {selected && <Check size={16} className="flex-none text-accent" aria-label="Open now" />}
    </button>
  )
}
