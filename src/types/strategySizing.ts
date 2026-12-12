import type { ExchangeKind } from './exchanges'

/**
 * Admin → Strategies → Sizing (2026-12-11): one coin's size changes beside
 * what each size earned. `GET /admin/strategy-sizing`.
 */

/** Whose trades: the master alone, or everyone real (master, customers, sub-master). */
export type SizingScope = 'master' | 'all'

/** A coin the tab can open (`GET /admin/strategy-sizing` with no ticker). */
export interface SizingCoin {
  exchange: ExchangeKind
  ticker: string
  /** Null when the coin has trades but its asset row is gone. */
  base_size: number | null
  max_size: number | null
  enabled: boolean | null
  /** The coin's logo (`assets.asset_image`), null when none or no asset row. */
  asset_image: string | null
  /** Signal feeds that may open trades on it; null = every feed. */
  feeds: string[] | null
  /** Real-money closes on it, counted like the "Everyone" view counts them. */
  trades: number
  /** The master account's closes on it (the "Master account" view). */
  master_trades: number
  /** UTC 'YYYY-MM-DD HH:MM:SS' of the newest close, per scope; null = none. */
  last_closed_at: string | null
  master_last_closed_at: string | null
}

/** A size change an admin made (base size and / or max position size). */
export interface SizingChange {
  /** UTC 'YYYY-MM-DD HH:MM:SS' — when the new size went live. */
  at: string
  base_from: number | null
  base_to: number | null
  max_from: number | null
  max_to: number | null
  /**
   * `history` = the change history (exact time, who). `signal_log` = before
   * that history began: dated by the first entry at the new size.
   */
  source: 'history' | 'signal_log'
  by: string | null
  /** signal_log only: the last entry at the OLD size — the change fell between. */
  after?: string
  /** A change saved while a position was open, live when it closed. */
  applied_after_close?: boolean
}

/** A stretch between two changes; the last runs to now (`to` null). */
export interface SizingPeriod {
  from: string
  to: string | null
  base_size: number | null
  max_size: number | null
}

/** One closed trade on the coin. */
export interface SizingTrade {
  id: number
  closed_at: string
  /** Its first entry (Signal Log); null before the Signal Log or unmatched. */
  opened_at: string | null
  strategy: string | null
  side: 'LONG' | 'SHORT' | null
  uni_id: string
  owner_name: string | null
  owner_role: string | null
  increments: number
  /** After exchange fees. */
  pnl: number | null
  pnl_gross: number | null
  /** What it adds to the scope's return, in % points (after / before fees). */
  share: number | null
  share_gross: number | null
  /** The base size it was opened at. */
  base_size: number | null
  /** The size its entries were placed at (a streak step included), averaged. */
  size_used: number | null
  /** entries = read off its own entries; period = the size live then. */
  size_source: 'entries' | 'period' | null
}

export interface StrategySizingData {
  exchange: ExchangeKind
  ticker: string
  scope: SizingScope
  asset: {
    id: number
    base_size: number
    max_size: number
    enabled: boolean
    pending: { base_size: number; max_size: number | null } | null
  } | null
  /** When the change history began; earlier changes come from the Signal Log. */
  history_since: string | null
  signal_log_since: string | null
  changes: SizingChange[]
  periods: SizingPeriod[]
  trades: SizingTrade[]
}
