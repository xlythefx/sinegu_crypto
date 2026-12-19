import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Coins, Search, X } from 'lucide-react'
import { coinColorMap } from '../../lib/chart'
import { fmtSigned } from '../../lib/format'
import { coinName } from '../../lib/dashboardCoins'
import { useFeeBasis } from '../../context/FeeBasisContext'
import { useIsMobile } from '../../hooks/useIsMobile'
import type { CoinListEntry } from '../../types/dashboard'

interface CoinFilterCloudProps {
  /** Every coin the account traded or holds (the API's `coin_list`). */
  list: CoinListEntry[]
  /** Picked keys; [] = every coin. */
  coins: string[]
  onToggle: (key: string) => void
  onClear: () => void
  /** A request is in flight for the current pick. */
  busy?: boolean
  /** The footer line saying what follows the pick; the dashboard's by default. */
  note?: string
}

const DASHBOARD_NOTE =
  'Every trade figure follows the coins picked. Your balance, high-water mark and commissions always show the whole account.'

/** Glass: the page shows through, blurred, so it reads as floating above it. */
const GLASS =
  'border border-border bg-[color-mix(in_srgb,var(--surface)_84%,transparent)] backdrop-blur-xl shadow-[0_18px_48px_rgba(0,0,0,0.35)]'

/** Over this many coins the list gets a search box. */
const SEARCH_FROM = 8

/**
 * The dashboard's floating coin filter (2026-12-15, "a floating cloud filter
 * on the right side"). Picking coins narrows every trade figure on the page —
 * P&L, ratios, %, the curve, the calendar, the per-coin cards — to them; the
 * balance, high-water mark and commissions stay the whole account's, which
 * the panel says. Positions mounts it too (2026-12-15, same `?coins=` pick,
 * narrowing the rows it already loaded) with its own `note`.
 *
 * Desktop: a tab on the right edge that opens a glass panel floating over
 * the page (Esc, the ✕ or a click outside closes it; picks stay). Phone: a
 * round button bottom-right that opens the same list as a bottom sheet.
 */
export default function CoinFilterCloud({
  list,
  coins,
  onToggle,
  onClear,
  busy = false,
  note = DASHBOARD_NOTE,
}: CoinFilterCloudProps) {
  const [open, setOpen] = useState(false)
  const phone = useIsMobile(900)
  const panelRef = useRef<HTMLDivElement>(null)
  const handleRef = useRef<HTMLButtonElement>(null)

  // Esc closes; on desktop a click outside the panel (and its tab) does too.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (panelRef.current?.contains(t) || handleRef.current?.contains(t)) return
      setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    if (!phone) document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [open, phone])

  // The phone sheet holds the page still behind it.
  useEffect(() => {
    if (!open || !phone) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open, phone])

  if (list.length === 0) return null
  const active = coins.length > 0

  const body = (
    <CoinFilterBody
      list={list}
      coins={coins}
      onToggle={onToggle}
      onClear={onClear}
      onClose={() => setOpen(false)}
      busy={busy}
      note={note}
    />
  )

  if (phone) {
    return (
      <>
        <button
          ref={handleRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-label={active ? `Coin filter: ${coins.length} picked` : 'Filter by coin'}
          className={`fixed right-4 bottom-[calc(20px+env(safe-area-inset-bottom))] z-50 inline-flex h-[52px] items-center gap-2 rounded-pill px-4 text-[13px] font-bold ${GLASS} ${
            active ? 'border-accent-line text-accent' : 'text-text'
          }`}
        >
          <Coins size={18} />
          {active ? `${coins.length} coin${coins.length === 1 ? '' : 's'}` : 'Coins'}
        </button>
        {open &&
          createPortal(
            <div className="fixed inset-0 z-[1000] flex items-end bg-[rgba(0,0,0,0.5)] backdrop-blur-[2px] animate-[fadeup_0.2s_ease_both]">
              <div className="absolute inset-0" aria-hidden="true" onClick={() => setOpen(false)} />
              <div
                ref={panelRef}
                role="dialog"
                aria-label="Filter by coin"
                className={`relative w-full max-h-[82vh] overflow-hidden rounded-t-[24px] pb-[env(safe-area-inset-bottom)] ${GLASS}`}
              >
                <span aria-hidden="true" className="mx-auto mt-2.5 block h-1 w-10 rounded-full bg-border" />
                {body}
              </div>
            </div>,
            document.body,
          )}
      </>
    )
  }

  return (
    <>
      {/* The tab on the right edge: always there, gold while coins are picked. */}
      <button
        ref={handleRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={active ? `Coin filter: ${coins.length} picked` : 'Filter by coin'}
        className={`fixed right-0 top-1/2 z-50 -translate-y-1/2 flex flex-col items-center gap-2 rounded-l-[16px] border-r-0 px-2.5 py-3.5 transition-[padding,color] hover:pr-3.5 ${GLASS} ${
          active ? 'border-accent-line text-accent' : 'text-muted hover:text-text'
        } ${open ? 'opacity-0 pointer-events-none' : ''}`}
      >
        <Coins size={18} />
        <span className="font-mono text-[10.5px] font-bold tracking-[1px] [writing-mode:vertical-rl] rotate-180">
          COINS
        </span>
        {active && (
          <span className="grid h-5 min-w-5 place-items-center rounded-pill bg-accent px-1 font-mono text-[10.5px] font-extrabold text-on-accent">
            {coins.length}
          </span>
        )}
      </button>
      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label="Filter by coin"
          className={`fixed right-4 top-1/2 z-50 w-[288px] max-h-[min(640px,calc(100vh-120px))] -translate-y-1/2 overflow-hidden rounded-[22px] animate-[fadeup_0.25s_ease-out] ${GLASS}`}
        >
          {body}
        </div>
      )}
    </>
  )
}

function CoinFilterBody({
  list,
  coins,
  onToggle,
  onClear,
  onClose,
  busy,
  note,
}: {
  list: CoinListEntry[]
  coins: string[]
  onToggle: (key: string) => void
  onClear: () => void
  onClose: () => void
  busy: boolean
  note: string
}) {
  const { afterFees } = useFeeBasis()
  const [query, setQuery] = useState('')
  const shown = useMemo(() => {
    const q = query.trim().toUpperCase()
    return q ? list.filter((c) => c.key.includes(q) || coinName(c.symbol).toUpperCase().includes(q)) : list
  }, [list, query])
  // A picked coin no longer in the list (a link from another account) still
  // shows, so it can be taken off.
  const missing = coins.filter((k) => !list.some((c) => c.key === k))
  // One colour per coin over the WHOLE list, so a coin keeps its colour
  // while the search narrows the rows.
  // …and the SAME colour the chart and the coin cards give it (coinColorMap).
  const colors = useMemo(() => new Map(Object.entries(coinColorMap(list.map((c) => c.key)))), [list])
  const none = coins.length === 0

  return (
    <div className="flex max-h-[inherit] flex-col">
      <div className="flex items-center justify-between gap-3 px-4 pt-3.5 pb-2.5">
        <div className="min-w-0">
          <div className="font-display text-[15px] font-extrabold leading-tight">Filter by coin</div>
          <div className="text-[11.5px] text-muted">
            {busy ? 'Updating…' : none ? 'Showing every coin' : `Showing ${coins.length} of ${list.length}`}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="grid h-9 w-9 flex-none place-items-center rounded-full text-muted transition-colors hover:bg-surface2 hover:text-text"
        >
          <X size={17} />
        </button>
      </div>

      {list.length > SEARCH_FROM && (
        <label className="mx-4 mb-2 flex h-9 items-center gap-2 rounded-btn border border-hair bg-surface2 px-2.5 text-muted focus-within:border-accent-line">
          <Search size={14} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search coins"
            className="min-w-0 flex-1 bg-transparent text-[13px] text-text outline-none placeholder:text-faint"
          />
        </label>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-2">
        <CoinRow
          label="Every coin"
          sub={`${list.length} coin${list.length === 1 ? '' : 's'}`}
          checked={none}
          onClick={onClear}
        />
        <div className="mx-1.5 my-1.5 h-px bg-hair" />
        {shown.map((c) => {
          const pnl = afterFees ? c.pnl : c.pnl_gross
          return (
            <CoinRow
              key={c.key}
              color={colors.get(c.key)}
              label={coinName(c.symbol)}
              sub={
                c.trades > 0
                  ? `${c.trades} trade${c.trades === 1 ? '' : 's'}${c.open ? ' · open now' : ''}`
                  : 'Open now · no closes yet'
              }
              figure={c.trades > 0 ? fmtSigned(pnl) : undefined}
              negative={pnl < 0}
              checked={coins.includes(c.key)}
              onClick={() => onToggle(c.key)}
            />
          )
        })}
        {missing.map((k) => (
          <CoinRow key={k} label={coinName(k)} sub="No trades in this view" checked onClick={() => onToggle(k)} />
        ))}
        {shown.length === 0 && (
          <p className="px-2 py-3 text-[12.5px] text-muted">No coin matches “{query}”.</p>
        )}
      </div>

      <div className="border-t border-hair px-4 py-3">
        <p className="text-[11px] leading-[1.5] text-muted">{note}</p>
        {!none && (
          <button
            type="button"
            onClick={onClear}
            className="mt-2.5 h-9 w-full rounded-btn border border-border bg-surface2 text-[12.5px] font-bold text-text transition-colors hover:border-accent-line"
          >
            Show every coin
          </button>
        )}
      </div>
    </div>
  )
}

function CoinRow({
  label,
  sub,
  figure,
  negative = false,
  color,
  checked,
  onClick,
}: {
  label: string
  sub: string
  figure?: string
  negative?: boolean
  color?: string
  checked: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onClick}
      className={`flex min-h-[48px] w-full items-center gap-2.5 rounded-row border px-2.5 py-2 text-left transition-[border-color,background-color] duration-150 ${
        checked ? 'border-accent-line bg-accent-soft' : 'border-transparent hover:bg-surface2'
      }`}
    >
      <span
        aria-hidden="true"
        className={`grid h-[18px] w-[18px] flex-none place-items-center rounded-[5px] border ${
          checked ? 'border-accent bg-accent text-on-accent' : 'border-border bg-surface2'
        }`}
      >
        {checked && <Check size={12} strokeWidth={3} />}
      </span>
      {color && <span aria-hidden="true" className="h-[9px] w-[9px] flex-none rounded-[3px]" style={{ background: color }} />}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-extrabold text-text">{label}</span>
        <span className="block truncate font-mono text-[10.5px] text-muted">{sub}</span>
      </span>
      {figure && (
        <span className={`flex-none font-mono text-[12px] font-bold ${negative ? 'text-red' : 'text-green'}`}>
          {figure}
        </span>
      )}
    </button>
  )
}
