import { canSeeAdmin } from '../../lib/roles'
import type { UserRole } from '../../types/auth'
import type { ExchangeKind } from '../../types/exchanges'

export interface ExchangeMeta {
  label: string
  /** Brand color (matches the dots used in the top-bar filter). */
  color: string
  /**
   * Square brand tile served from `public/` (the site root). Render it through
   * `ExchangeLogo`, which sizes and rounds it and falls back to the label's
   * initial if the file fails to load.
   */
  logo: string
  available: boolean
  blurb: string
  /**
   * Whether the venue has a non-live environment the engine can route a demo
   * account to (Binance: testnet.binancefuture.com; MEXC:
   * futures.testnet.mexc.com; Bybit: Demo Trading at api-demo.bybit.com).
   * Without one the wizard skips the live/demo step and the API refuses
   * `demo: true` — a "demo" row on such a venue could only ever be a live
   * account wearing the wrong badge.
   */
  hasTestnet: boolean
  /**
   * Live in the engine, but not yet offered to customers: only staff
   * (`canSeeAdmin`, testers included) may CONNECT one. Bybit is that today —
   * it trades, it just has not run long enough on a real customer account to
   * sell. MEXC opened to customers on 2026-11-06 and was closed again on
   * 2026-11-23 (owner: "disable MEXC for now").
   *
   * Opening a venue is BOTH halves: the box's EXCHANGES_STAFF_ONLY (server
   * first, so the wizard never offers what the API refuses) and this flag.
   *
   * Client twin of the API's `config('exchanges.staff_only')`, which is the
   * real enforcement (`EXCHANGE_RESTRICTED`, 403). This one only decides what
   * the wizard offers, and a customer is shown the same "Coming soon" a venue
   * without tables gets — for them that is the whole truth.
   *
   * Connecting only. An account already on the venue keeps trading and can
   * always be renamed or disconnected; restricting a venue must never trap
   * someone's keys inside it.
   */
  staffOnly: boolean
}

export const EXCHANGE_META: Record<ExchangeKind, ExchangeMeta> = {
  binance: {
    label: 'Binance',
    color: '#f0b90b',
    logo: '/binance-logo.jpg',
    available: true,
    blurb: 'Connect your Binance account with trade-only API keys',
    hasTestnet: true,
    staffOnly: false,
  },
  bybit: {
    label: 'Bybit',
    color: '#f7a600',
    logo: '/bybit-logo.png',
    available: true,
    blurb: 'Connect your Bybit USDT perpetuals account with trade-only API keys',
    hasTestnet: true,
    staffOnly: true,
  },
  mexc: {
    label: 'MEXC',
    color: '#1972e2',
    logo: '/mexc-logo.jpg',
    available: true,
    blurb: 'Connect your MEXC futures account with trade-only API keys',
    hasTestnet: true,
    staffOnly: true,
  },
}

export const EXCHANGE_ORDER: ExchangeKind[] = ['binance', 'bybit', 'mexc']

/** The exchanges that are wired at all — before any per-user restriction. */
export const AVAILABLE_EXCHANGES: ExchangeKind[] = EXCHANGE_ORDER.filter(
  (k) => EXCHANGE_META[k].available,
)

/**
 * Whether THIS user may connect a new account on this venue. A staff-only
 * venue admits the full admins — testers included, as the API does.
 */
export function canConnectExchange(
  kind: ExchangeKind,
  role: UserRole | undefined,
): boolean {
  const meta = EXCHANGE_META[kind]
  return meta.available && (!meta.staffOnly || canSeeAdmin(role))
}

/** The venues the connect wizard may offer this user, in display order. */
export function connectableExchanges(role: UserRole | undefined): ExchangeKind[] {
  return AVAILABLE_EXCHANGES.filter((k) => canConnectExchange(k, role))
}

/**
 * The exchange an `assets.broker` label names ('Binance', 'Bybit', 'MEXC'),
 * or null when it is empty or names something else. Case-insensitive: the
 * label is free text in the DB, and the engine's lookup by it is too (MySQL
 * collation).
 */
export function exchangeFromBroker(broker: string | null | undefined): ExchangeKind | null {
  const raw = (broker ?? '').trim().toLowerCase()
  if (!raw) return null
  return (
    EXCHANGE_ORDER.find((k) => k === raw || EXCHANGE_META[k].label.toLowerCase() === raw) ?? null
  )
}

/** Rows from an API that predates the `exchange` column are Binance rows. */
export function exchangeOf(account: { exchange?: ExchangeKind | null }): ExchangeKind {
  return account.exchange ?? 'binance'
}

/**
 * "Binance, MEXC": the venues a set of trades was on, in the canonical order
 * (`EXCHANGE_ORDER`), '' when there are none. An unknown kind shows as sent
 * rather than vanishing. Shared by the admin strategy cards and the
 * customer's strategy page, which both printed "Binance" for every strategy
 * until 2026-11-27 / 2026-11-30.
 */
export function venueLabel(kinds: string[]): string {
  const rank = (k: string) => {
    const i = EXCHANGE_ORDER.indexOf(k as ExchangeKind)
    return i === -1 ? EXCHANGE_ORDER.length : i
  }
  return [...kinds]
    .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
    .map((k) => (k in EXCHANGE_META ? EXCHANGE_META[k as ExchangeKind].label : k))
    .join(', ')
}
