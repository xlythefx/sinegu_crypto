import type { AssetSide } from './assets'
import type { FeeSource, PeriodReturns, TradeStreak } from './dashboard'
import type { ExchangeKind } from './exchanges'
import type { SignalFeed } from '../lib/assetFeeds'
import type { CoinTradingStatus } from '../lib/coinTrading'
import type { ApiInvoice } from '../lib/billing'
import type { TradeSide } from '../lib/tradeSide'

// Single source of truth — admin tables render the same roles the session
// carries, so these must never drift apart. Imported as well as re-exported:
// the types below use them, and a bare `export … from` binds no local name.
import type { UserRole, UserStatus } from './auth'

export type { UserRole, UserStatus }

/**
 * The address of one exchange account. Accounts live in one table per
 * exchange and ids collide across them, so an id alone names a different row
 * on every venue — every admin write carries both.
 */
export interface ApiKeyRef {
  exchange: ExchangeKind
  id: number
}

/** One transfer from the exchange's own ledger, and whether we store it. */
export interface LedgerTransfer {
  tran_id: string
  type: 'DEPOSIT' | 'WITHDRAWAL'
  amount: number
  /** ISO-8601, UTC. */
  at: string
  stored: boolean
}

/** What applying an account's exchange ledger would change (preview). */
export interface LedgerPlan {
  exchange: ExchangeKind
  account_id: number
  wallet_balance: number
  /** Oldest row the exchange still keeps. */
  ledger_start: string | null
  ledger_rows: number
  sums: Record<string, number>
  unclassified_types: string[]
  transfers: LedgerTransfer[]
  missing_count: number
  /** Stored transfers the exchange does not know — block the apply. */
  unknown_stored: { tran_id: string; type: string; amount: number; at: string }[]
  initial_deposit: { before: number | null; after: number }
  total_deposit: { before: number; after: number }
  invoices: number
  /** Non-empty = the apply is refused, and says why. */
  problems: string[]
  changes: boolean
}

/** The `?exchange=` scope an admin read runs under. */
export type AdminExchangeScope = 'all' | ExchangeKind

/** Exchange account row nested under an admin user (API keys pre-masked). */
export interface AdminUserAccount {
  id: number
  name: string
  /** Which exchange's table the row lives in (ids repeat across tables). */
  exchange: ExchangeKind
  api_key: string | null
  demo: boolean
  /** A sandbox / invoice-scenario scratch account — not a real connection (API from 2026-11-26). */
  sandbox?: boolean
  enabled: boolean
  balance: number
  unrealized_pnl: number
  currency_type: string | null
  deleted_at: string | null
  /** 'blocked' = the exchange refuses the key (API from 2026-11-11). */
  key_status?: string | null
  key_blocked_at?: string | null
}

/**
 * Is the bot trading for this customer — and if not, why (API
 * `Admin\CustomerStatus`, 2026-11-11). Same verdict on the list and the profile.
 */
export type TradingState =
  | 'trading'
  | 'paused_unpaid'
  | 'key_blocked'
  | 'below_min'
  | 'deposit_unknown'
  | 'off'
  | 'suspended'
  | 'demo'
  | 'demo_only'
  | 'disconnected'
  | 'no_exchange'

export interface TradingVerdict {
  state: TradingState
  label: string
  exchange?: string | null
  /** The unpaid invoice that paused it. */
  invoice_id: number | null
  /** When the key was refused. */
  since: string | null
}

/** card = Stripe, crypto = USDT / Coinsbuy, manual = marked paid by an admin. */
export type PaymentKind = 'card' | 'crypto' | 'manual' | 'unknown'

export interface CustomerStanding {
  trading: TradingVerdict
  key_problem: boolean
  owes: { amount: number; count: number; overdue: boolean }
  last_payment: { invoice_id: number; amount: number; paid_at: string | null; kind: PaymentKind; label: string } | null
  /** Closed P&L after fees this calendar month (UTC), real money only. */
  pnl_month: number
}

/** One user_credentials row as returned by GET /admin/users. */
export interface AdminUser {
  uni_id: string
  name: string
  email: string
  status: UserStatus
  type: UserRole
  /** false = signed up but never typed the emailed code; not in the approval queue. */
  email_verified?: boolean
  realized_percentage?: number
  unrealized_percentage?: number
  created_at: string | null
  last_activity: string | null
  /** Omitted for a read-only collaborator — read it as `accounts ?? []`. */
  accounts?: AdminUserAccount[]
  /** Full admins only (billing) — absent for a collaborator and on an older API. */
  trading?: TradingVerdict
  key_problem?: boolean
  owes?: CustomerStanding['owes']
  last_payment?: CustomerStanding['last_payment']
  pnl_month?: number
}

import type { StrategyTrade } from '../lib/strategyStats'

/** Whose trades a strategy is measured on. */
export type StrategyScope = 'master' | 'customers' | 'all'

/** GET /admin/strategies — global toggle map + tagged closed trades. */
export interface StrategiesData {
  /** strategy_key → enabled; a missing key means enabled. */
  enabled: Record<string, boolean>
  trades: StrategyTrade[]
}

/** One closed trade inside a calendar day. */
export interface DailyPnlTrade {
  /** `binance_pastpositions.id` — names the row for an admin correction. */
  id: number
  symbol: string
  position_side: string
  position_amt: number
  realized_pnl: number
  /** Already deducted from `realized_pnl`; null on a gross row. */
  exchange_fee: number | null
  fee_source: FeeSource
  exit_price: number | null
  side: string
  strategy: string | null
  closed_at: string
  /** Owner — only on a calendar pooling several users (the admin Platform view). */
  uni_id?: string
  name?: string
}

/** One day's aggregate + its trades (after fees; before fees beside it). */
export interface DailyPnlDay {
  total: number
  total_gross: number
  /** Balance the day started with; the denominator of `pct` (null = none on record). */
  start_balance: number | null
  /** `total` over `start_balance`, in percent. */
  pct: number | null
  pct_gross: number | null
  fees: number
  wins: number
  losses: number
  trades: DailyPnlTrade[]
}

/** GET /admin/daily-pnl — master account closed P&L keyed by YYYY-MM-DD. */
export type DailyPnlMap = Record<string, DailyPnlDay>

/** One open position from GET /admin/positions. */
export interface AdminOpenPosition {
  id: number
  /** The table this row lives in — stamped by the per-user endpoint. */
  exchange?: ExchangeKind
  account_id: number | null
  account_name: string | null
  account_balance: number
  symbol: string
  position_side: string
  position_amt: number
  /** The MARK price (now), falling back to the entry when no mark is stored. */
  price: number
  /** The exchange's average entry over everything still open in the position. */
  entry_price: number | null
  unrealized_pnl: number
  /** The strategy that opened it (its entry tag); null = none on record.
   *  Optional: only the per-user read sends it, from 2026-12-28. */
  strategy?: string | null
  /** Streak sizing at entry, every figure, read off the position's entry tag;
   *  null = normal size. Optional: an API from before 2026-10-19 omits it. */
  streak?: TradeStreak | null
  broker: string
}

/**
 * Who closed a trade (API CloseSource, 2026-10-14): `bot` = the trading
 * engine's exit (a TradingView exit, a retry or an admin's manual close),
 * `outside` = closed on the exchange without the bot (the customer by hand,
 * their own take-profit / stop-loss, a liquidation). null = not judged yet
 * (history from before the signal log, sandbox rows, the last few minutes).
 */
export type CloseSource = 'bot' | 'outside' | null

/** One closed trade from GET /admin/positions. */
export interface AdminPastTrade {
  id: number
  /** The table this row lives in — stamped by the per-user endpoint. */
  exchange?: ExchangeKind
  account_id: number | null
  account_name: string | null
  account_balance: number
  symbol: string
  /** Exit price. */
  price: number
  /** Null when the close row never recorded its entry. */
  entry_price?: number | null
  /** NET of `exchange_fee` — matches the trade in the exchange's own app. */
  realized_pnl: number
  /** The exchange has not reported the result yet: `realized_pnl` is 0 for
   *  "unknown", and it counts in no win rate. Absent on an older API. */
  result_pending?: boolean
  /** This trade's own %, after / before fees (its P&L over the balance it was
   *  sized on). Null = no balance on record; absent on an older API. */
  pct?: number | null
  pct_gross?: number | null
  /** Commission + funding already deducted; null on a gross row. */
  exchange_fee: number | null
  fee_source: FeeSource
  /** The trade's direction: LONG / SHORT (BOTH on an old one-way row).
   *  Optional: an API from before 2026-10-14 does not send it. */
  position_side?: string
  /** The order that CLOSED the trade — BUY closes a short. Not the direction;
   *  `lib/tradeSide.ts` reads it only as a fallback. */
  side: string
  strategy: string | null
  closed_at: string
  position_amt: number
  broker: string
  /** Optional: an API from before 2026-10-14 does not send it. */
  close_source?: CloseSource
  /** Streak sizing at entry, every figure; null = normal size. */
  streak?: TradeStreak | null
}

/** GET /admin/positions — open positions + closed trades across all accounts. */
export interface AdminPositionsData {
  positions: AdminOpenPosition[]
  trades: AdminPastTrade[]
}

/** PUT /admin/positions/{id} — every field the admin may correct on an open
 *  row. Ownership (api_key / uni_id) is not among them by design. */
export interface AdminPositionUpdate {
  symbol: string
  position_side: string
  position_amt: number
  mark_price: number
  unrealized_profit: number
}

/** PUT /admin/past-positions/{id} — same, for a closed trade. The direction
 *  is written; the API derives the closing order (`side`) from it. */
export interface AdminPastTradeUpdate {
  symbol: string
  position_side: TradeSide
  position_amt: number
  exit_price: number
  realized_pnl: number
  strategy: string | null
  closed_at: string
}

/** Defined with the trader-facing asset types; re-exported for admin callers. */
export type { AssetSide } from './assets'

/** Which kind of run a streak step answers: losing trades in a row, or winning ones. */
export type StreakKind = 'loss' | 'win'

/**
 * One step of an asset's streak ladder: after `streak` losing (or winning)
 * trades in a row on the coin, the next entry uses `size` instead of
 * base_size. `size` is in the same units as base_size (per 1,000 USDT of
 * balance), so it scales with each account's balance exactly the same way.
 */
export interface AssetStreakSize {
  kind: StreakKind
  /** Trades in a row this step starts at, 1–10 — unique per kind. */
  streak: number
  size: number
}

/** One assets row as returned by GET /admin/assets. */
export interface AdminAsset {
  asset_id: number
  ticker: string
  type: string | null
  broker: string | null
  side: AssetSide
  asset_image: string | null
  max_increments: number
  base_size: number
  /**
   * The coin's own leverage (1–125): every entry asks the exchange for it
   * instead of the leverage the TradingView alert names. null = not set, so
   * the alert's applies (25× when it names none). Applies at once.
   */
  leverage: number | null
  enabled: boolean
  /**
   * "Who trades it" (2026-12-10): the signal feeds that may OPEN trades on
   * this coin, e.g. ['submaster'] = the sub-master only; null = everyone.
   * Exits are never refused. See lib/assetFeeds.
   */
  feeds: SignalFeed[] | null
  /** Streak sizing switch. Off = every entry uses base_size. */
  streak_sizing_enabled: boolean
  /**
   * Configured steps: loss steps shallowest first, then win steps shallowest
   * first. A gap carries the step below it of the same kind (or base_size).
   */
  streak_sizes: AssetStreakSize[]
  /**
   * Kill switch: after this many losing trades in a row by the MASTER account
   * on this coin (1–10), the API switches the coin off for everyone
   * (`enabled` = false). null = no kill switch. Independent of streak sizing.
   */
  kill_switch_losses: number | null
  /**
   * When the kill switch switched the coin off (UTC); null = it has not.
   * Turning the coin back on clears it. Killed = `!enabled && killed_at`.
   */
  killed_at: string | null
  /** The server's own sentence for why it tripped, e.g. "The master lost 3 trades in a row on LTCUSDT." */
  killed_reason: string | null
  /** When the kill switch started counting (set, or the coin turned back on); only later losses count. */
  kill_switch_armed_at: string | null
  created_at: string | null
  updated_at: string | null
  /**
   * A size change (base size, max position size, streak steps) saved while
   * the main account held this coin: it WAITS and goes live when that
   * position closes (API PendingSizing). null = nothing waiting. The live
   * columns above are what the bot trades right now.
   */
  pending_sizing: AssetPendingSizing | null
  /**
   * The main account's balance on this coin's exchange and the coin's last
   * signal price: the inputs for "one entry = 2,100 RENDER = $4,600". Either
   * may be null (no main account there, no signal yet).
   */
  main_account: { balance: number | null; price: number | null }
}

/** What a waiting size change waits for: the main account's position, or (no main account on the venue) any open one. */
export type PendingHolder =
  | { who: 'main'; side: 'LONG' | 'SHORT'; amount: number }
  | { who: 'accounts'; accounts: number }

export interface AssetPendingSizing {
  base_size: number
  max_increments: number
  streak_sizing_enabled: boolean
  streak_sizes: AssetStreakSize[]
  /** UTC ISO. */
  since: string | null
  by_name: string | null
  /** null = nothing holds the coin any more; it goes live within a minute. */
  waits_for: PendingHolder | null
}

/** One line of Admin -> Trading Assets -> Change history (GET /admin/assets/history). */
export type AssetChangeEvent =
  | 'created'
  | 'updated'
  | 'waiting'
  | 'applied'
  | 'cancelled'
  | 'deleted'
  | 'kill_switch'

export interface AssetChangeRow {
  id: number
  asset_id: number | null
  ticker: string
  broker: string | null
  event: AssetChangeEvent
  /** The admin, or "Automatic" / "Kill switch" for the system. */
  actor_name: string | null
  is_system: boolean
  /** field -> {from, to}: base_size, max_increments, enabled, side, kill_switch_losses, streak_sizing_enabled, streak_sizes, ... */
  changes: Record<string, { from: unknown; to: unknown }>
  note: string | null
  /** UTC ISO. */
  created_at: string | null
}

export interface AssetHistoryPage {
  changes: AssetChangeRow[]
  has_more: boolean
}

/**
 * Payload for creating / updating an asset.
 *
 * The two streak-sizing fields are OPTIONAL on purpose: when
 * `streak_sizing_enabled` is absent the API leaves the ladder untouched,
 * which is what the asset card's enable/disable toggle relies on (it
 * re-posts the asset fields only). A payload that sends it owns the whole
 * ladder — no `streak_sizes` then means no steps.
 *
 * `kill_switch_losses` follows the same rule: absent = unchanged, null = no
 * kill switch, 1–10 = the master's losses in a row that switch the coin off.
 */
export interface AssetInput {
  ticker: string
  type: string | null
  broker: string | null
  side: AssetSide
  /** Optional on an update: absent = unchanged (the card's on/off switch sends neither). */
  max_increments?: number
  base_size?: number
  enabled: boolean
  streak_sizing_enabled?: boolean
  streak_sizes?: AssetStreakSize[]
  kill_switch_losses?: number | null
  /** Absent = unchanged (the card's on/off switch), null = not set (the alert's leverage applies). */
  leverage?: number | null
  /** Who trades it: absent = unchanged (the card's on/off switch), null = everyone. */
  feeds?: SignalFeed[] | null
}

/**
 * PUT /admin/assets/{id}/streak-sizing — replaces the switch and the whole
 * ladder. `kill_switch_losses` is optional: absent = unchanged, null = off.
 */
export interface AssetStreakSizingInput {
  streak_sizing_enabled: boolean
  streak_sizes: AssetStreakSize[]
  kill_switch_losses?: number | null
}

/**
 * GET /admin/assets/{id}/streaks — how many of the accounts the engine
 * trades on this asset's venue sit on each run right now. `run` is SIGNED:
 * −3 = three losses in a row, +2 = two wins in a row, 0 = no closed trade on
 * the coin yet. |run| is capped at `depth`, so `run === -depth` means "depth
 * or more losses". Only non-empty buckets are listed, run ascending.
 * `exchange` is null when the asset's broker is not a supported venue (then
 * `runs` is empty).
 */
export interface AssetStreaks {
  exchange: string | null
  symbol: string
  depth: number
  /**
   * The master's run on the coin, which every customer (and the master)
   * sizes on since 2026-11-13. null = no real-money master on this venue,
   * so every account is on its own run.
   */
  masterRun: number | null
  /** Accounts counted across every bucket. */
  accounts: number
  runs: { run: number; accounts: number }[]
}

/** One sandbox (test-tagged) user row as returned by GET /admin/sandbox/users. */
export interface SandboxUser {
  uni_id: string
  name: string
  email: string
  status: UserStatus
  type: UserRole
  created_at: string | null
  positions_count: number
}

/** Payload for creating a test user (blank fields are auto-generated server-side). */
export interface TestUserInput {
  name?: string
  email?: string
  password?: string
  status?: UserStatus
  type?: UserRole
}

/** A single fabricated past-position row (the template for inserts). */
export interface SandboxPositionField {
  symbol: string
  position_side: 'LONG' | 'SHORT'
  position_amt: number
  entry_price: number
  exit_price: number
  realized_pnl: number
  side?: 'BUY' | 'SELL'
  strategy: string
  closed_at: string // 'YYYY-MM-DD'
}

/**
 * Payload for POST /admin/sandbox/positions.
 * `count` mode inserts `count` rows; `range` mode inserts exactly one row per
 * calendar day between date_from/date_to with a P&L rolled inside the bounds.
 */
export interface SandboxPositionInput {
  uni_id: string
  mode?: 'count' | 'range'
  count?: number
  randomize: boolean
  date_from?: string // 'YYYY-MM-DD' (range mode)
  date_to?: string // 'YYYY-MM-DD' (range mode)
  pnl_min?: number
  pnl_max?: number
  position?: SandboxPositionField
}

/* ---- invoice scenario runner (/admin/sandbox/invoice-scenarios) ---- */

/** The world a scenario builds before it invoices. */
export interface ScenarioSetup {
  initial_deposit: number
  balance: number
  unrealized: number
  /** Realized P&L of each closed trade seeded into the billing month. */
  trades: number[]
  /** Wallet deposits recorded inside the month (negative = withdrawal). */
  deposits: number[]
  /** Closing HWM of a seeded previous month, or null for a first invoice. */
  prior_hwm: number | null
}

/** One asserted column: what the rules say vs what the invoice came out as. */
export interface ScenarioCheck {
  field: string
  label: string
  expected: number | string
  actual: number | string
  pass: boolean
}

/** A scenario as advertised by GET /admin/sandbox/invoice-scenarios. */
export interface InvoiceScenario {
  key: string
  title: string
  summary: string
  /** Caveat or policy question the scenario exposes — worth reading. */
  note: string | null
  setup: ScenarioSetup
}

/** A scenario after it has actually been run. */
export interface ScenarioResult extends InvoiceScenario {
  /** Plain-language log of what the runner did, in order. */
  steps: string[]
  checks: ScenarioCheck[]
  pass: boolean
  invoice: ApiInvoice
}

export interface ScenarioRunInput {
  uni_id: string
  /** Omit to run the whole suite. */
  keys?: string[]
  month_year?: string // 'YYYY-MM'
  /** Delete the scratch account and its rows when the run finishes. */
  cleanup?: boolean
}

export interface ScenarioRun {
  month_year: string
  rates: { realized: number; unrealized: number }
  cleaned_up: boolean
  account: { id: number; name: string; api_key: string }
  passed: number
  failed: number
  results: ScenarioResult[]
}

/**
 * Outcome of DELETE /admin/sandbox/invoices — with a `{uniId}` segment for one
 * user, without it for every user.
 */
export interface ClearInvoicesResult {
  /** 'all' = every user's invoices, 'user' = the selected one only. */
  scope?: 'all' | 'user'
  /** How many distinct users the deleted invoices belonged to. */
  users?: number
  deleted: number
  /** Settled invoices left alone because `include_paid` was off. */
  skipped_paid: number
}

/** GET /admin/master-stats — the master account + its trading statistics. */
export interface MasterStats {
  master: {
    uni_id: string
    name: string
    email: string
    account: {
      id: number
      name: string
      api_key: string | null
      demo: boolean
      enabled: boolean
      currency_type: string | null
    } | null
  }
  stats: {
    /** null when the balance poller has not written a value yet. */
    balance: number | null
    unrealized_pnl: number
    total_closed_pnl: number
    trades_executed: number
    active_positions: number
    closed_positions: number
    last_trade_at: string | null
  }
}

/** One bucket of the admin cumulative P&L series. */
export interface PerformancePoint {
  /** `YYYY-MM-DD` (daily), `YYYY-Www` (weekly) or `YYYY-MM` (monthly / all). */
  bucket: string
  pnl: number
  cumulative: number
}

/** One fixed window of the Performance Breakdown card. */
export interface PerformanceWindow {
  from: string
  to: string
  pnl: number
  trades: number
}

/** GET /admin/performance — cumulative series + fixed period snapshots. */
export interface AdminPerformance {
  period: string
  series: PerformancePoint[]
  breakdown: {
    daily: PerformanceWindow
    weekly: PerformanceWindow
    monthly: PerformanceWindow
  }
  /** Every symbol the master account has traded — powers the ticker filter. */
  tickers: string[]
}

/** Filters accepted by GET /admin/performance (they apply to `series` only). */
export interface PerformanceFilters {
  period?: 'daily' | 'weekly' | 'monthly' | 'all'
  from?: string
  to?: string
  exclude?: string[]
}

/* ============ admin user detail (/admin/users/{uniId}) ============ */

/** Account row nested under GET /admin/users/{uniId} — list shape + P&L extras. */
export interface AdminUserDetailAccount extends AdminUserAccount {
  /** Lifetime realized P&L summed from the account's past positions. */
  realized_pnl: number
  initial_deposit: number
  /** Latest invoice high-water mark for the account (null = never invoiced). */
  hwm: number | null
  /** The exchange's reason when it refused the key (e.g. IP_OR_PERMISSION). */
  key_error_reason?: string | null
  /** Why this account is or is not trading; null for a disconnected one. */
  trading?: TradingVerdict | null
}

/**
 * GET /admin/users/{uniId} — one user with profile, fee shares and accounts.
 * For a read-only collaborator the API OMITS the fee shares and the accounts
 * (they carry api-key fields), so every one of those is optional here.
 */
export interface AdminUserDetail {
  uni_id: string
  name: string
  email: string
  status: UserStatus
  type: UserRole
  realized_percentage?: number
  unrealized_percentage?: number
  affiliate_percentage?: number
  user_profile: string | null
  user_banner: string | null
  created_at: string | null
  last_activity: string | null
  /** Absent for a read-only collaborator — the header then hides the stat. */
  referrals_count?: number
  accounts?: AdminUserDetailAccount[]
  /** Why this user may not be deleted; empty = deletable. Absent for a collaborator. */
  delete_blockers?: string[]
  /** Trading / owes / last payment — full admins only. */
  standing?: CustomerStanding | null
  /** Who brought them in through a referral link. */
  referred_by?: { uni_id: string; name: string } | null
  /** Typed at sign-up or in Settings (unverified); `discord_linked` = confirmed through Discord sign-in. */
  contacts?: { telegram: string | null; discord: string | null; discord_linked: boolean; whatsapp?: string | null }
}

/** One line of a customer's Timeline (GET /admin/users/{uniId}/timeline). */
export interface TimelineEvent {
  at: string
  /** `customer` = something they did themselves; `signin` = a sign-in (2026-11-23). */
  kind: 'signup' | 'admin' | 'account' | 'key' | 'trade' | 'invoice' | 'payment' | 'note' | 'customer' | 'signin'
  tone: 'good' | 'bad' | 'neutral' | 'info' | 'note'
  title: string
  detail: string | null
  /** The admin (or "System") who did it, or a note's author. */
  by: string | null
  invoice_id: number | null
  note_id: number | null
}

/** One signal that reached this customer (GET /admin/users/{uniId}/signals). */
export interface CustomerSignal {
  log_id: number
  at: string | null
  exchange: string
  feed: string | null
  action: string
  ticker: string
  /** The alert's strategy, as the bot named it. Optional on an older API. */
  strategy?: string | null
  account: string | null
  status: 'filled' | 'skipped' | 'failed' | string
  reason: { key: string; label: string; severity: 'normal' | 'problem' | string } | null
}

export interface CustomerSignals {
  signals: CustomerSignal[]
  last_7_days: { filled: number; skipped: number; failed: number }
}

/**
 * GET /admin/users/{uniId}/summary?exchange= — headline stats from LIVE
 * accounts only, on the exchange(s) the page's pill names.
 */
export interface AdminUserSummary {
  /** The scope these figures were computed for. */
  exchange: AdminExchangeScope
  /** Connected accounts inside that scope — 0 means nothing on that venue. */
  accounts: number
  balance: number
  unrealized_pnl: number
  realized_pnl: number
  total_pnl: number
  equity: number
  net_deposits: number
  /** The % beside those dollars (the days' % added). Optional on an older API. */
  returns?: PeriodReturns
  /** Absent for a read-only collaborator (invoice data). */
  hwm?: number
  metrics: {
    total_trades: number
    wins: number
    losses: number
    win_rate: number | null
    /** null = no losing trades yet ("Perfect"). */
    profit_factor: number | null
    max_win_streak_days: number
    max_loss_streak_days: number
  }
  capital_flow: {
    deposits: number
    deposit_count: number
    withdrawals: number
    withdrawal_count: number
    net_flow: number
    initial_deposit: number
    /** Initial deposit + net flow. */
    capital: number
    /** Every deposit and withdrawal, newest first. */
    transfers: CapitalTransfer[]
  }
  /** Sums of `invoices.total_fee` for this user. Absent for a collaborator. */
  commissions?: {
    /** Invoices FOR the running month — always 0 until it ends; kept for older screens. */
    this_month: number
    all_time: number
    all_time_paid: number
    /** The fee building up this month if it ended now (null = not billed / not available). */
    month_estimate?: number | null
    month_estimate_note?: string
    last_invoice?: {
      id: number
      month_year: string
      total_fee: number
      status: 'paid' | 'pending' | 'overdue'
      paid_at: string | null
      kind: PaymentKind
    } | null
  }
}

/** What one coin holds open right now, under one strategy. */
export interface ScoreboardHeld {
  count: number
  sides: ('LONG' | 'SHORT')[]
  unrealized_pnl: number
}

/** One coin under a strategy on the user page's scoreboard. Plain keys are
 *  before exchange fees, `*_net` after. */
export interface ScoreboardCoin {
  /** Coin key (LTCUSDT = LTC_USDT). */
  coin: string
  /** As the exchange spells it. */
  symbol: string
  /** Closed trades in view; 0 = it only holds an open position. */
  trades: number
  realized_pnl: number
  realized_pnl_net: number
  fees: number
  /** The coin's share of each day, days added; null = nothing measured. */
  return_pct: number | null
  return_pct_net: number | null
  unmeasured_days: number
  win_rate: number | null
  win_rate_net: number | null
  first_close: string | null
  last_close: string | null
  /** Absent for a read-only collaborator. */
  open?: ScoreboardHeld | null
}

export interface ScoreboardStrategy {
  /** The strategy's name; "Untagged" = trades with none on record. */
  strategy: string
  trades: number
  realized_pnl: number
  realized_pnl_net: number
  fees: number
  return_pct: number | null
  return_pct_net: number | null
  unmeasured_days: number
  win_rate: number | null
  win_rate_net: number | null
  profit_factor: number | null
  profit_factor_net: number | null
  /** First / last close among the trades IN VIEW. */
  first_close: string | null
  last_close: string | null
  /** Its first close on these accounts whatever the dates; null = none yet. */
  first_close_ever: string | null
  coins: ScoreboardCoin[]
  /** Positions it holds open now. Absent for a read-only collaborator. */
  open?: number
  open_unrealized_pnl?: number
}

export interface ScoreboardOpenPosition {
  id: number
  exchange: ExchangeKind
  account_id: number | null
  account_name: string | null
  coin: string
  symbol: string
  side: 'LONG' | 'SHORT'
  position_amt: number
  entry_price: number | null
  /** The mark price (now). */
  price: number
  unrealized_pnl: number
  /** The strategy that opened it; null = none on record. */
  strategy: string | null
}

/**
 * GET /admin/users/{uniId}/scoreboard — the user page's first screen: the
 * closed trades in view as one line, by strategy and by coin, and what is
 * open now. The dates narrow closed trades only.
 */
export interface AdminUserScoreboard {
  exchange: AdminExchangeScope
  from: string | null
  to: string | null
  /** Connected accounts in scope. */
  accounts: number
  totals: {
    trades: number
    wins: number
    wins_net: number
    losses: number
    losses_net: number
    win_rate: number | null
    win_rate_net: number | null
    profit_factor: number | null
    profit_factor_net: number | null
    realized_pnl: number
    realized_pnl_net: number
    fees: number
    /** The account's days added over the dates (Total Return on Analytics). */
    return_pct: number | null
    return_pct_net: number | null
    unmeasured_days: number
    first_close: string | null
    last_close: string | null
  }
  strategies: ScoreboardStrategy[]
  /** Coin keys this account can trade that never traded and hold nothing. */
  untraded_coins: string[]
  /** Which coins take no new trade for this person (lib/coinTrading). */
  trading: CoinTradingStatus
  /** Absent for a read-only collaborator, like `open`. */
  open_positions?: ScoreboardOpenPosition[]
  open?: { count: number; unrealized_pnl: number }
}

/** One deposit / withdrawal in AdminUserSummary.capital_flow.transfers. */
export interface CapitalTransfer {
  /** Unique per exchange only — key rows by exchange + id. */
  id: number
  exchange: ExchangeKind
  type: 'deposit' | 'withdrawal'
  /** Absolute amount; `type` carries the direction. */
  amount: number
  currency: string
  /** UTC ISO, when the money moved on the exchange. */
  at: string
}

/** One row of GET /admin/affiliate/users/{uniId}/referrals. */
export interface UserReferralRow {
  referred_user_uni_id: string
  name: string
  email: string | null
  referral_code?: string
  referred_at: string | null
}

/**
 * Body of POST /admin/users — an account typed in by an admin rather than
 * self-registered. Name/email/password are required; the rest fall back to the
 * API's defaults (role `user`, status `active`, the standard fee percentages).
 */
export interface AdminUserCreateInput {
  name: string
  email: string
  password: string
  type?: UserRole
  status?: UserStatus
  realized_percentage?: number
  unrealized_percentage?: number
  affiliate_percentage?: number
}

/** Body of PUT /admin/users/{uniId} — every field optional. */
export interface AdminUserUpdateInput {
  realized_percentage?: number
  unrealized_percentage?: number
  affiliate_percentage?: number
  status?: 'active' | 'suspended'
  /** Role change. The API refuses self-changes and a second master. */
  type?: UserRole
}

/* ============ bot engine (/admin/engine/*) ============ */

/** systemd unit state; null when the service is unavailable (local dev). */
export type EngineState = 'active' | 'inactive' | 'failed' | 'activating'

/**
 * Signal/job counters from the engine's /health endpoint. Typed defensively —
 * the engine may add counters, so unknown keys are allowed too.
 */
export interface EngineMetrics extends Record<string, number | undefined> {
  received?: number
  rejected?: number
  jobs_dispatched?: number
  jobs_done?: number
  accounts_traded?: number
  accounts_failed?: number
  accounts_skipped?: number
}

/**
 * The engine's /health JSON. Every field is optional/nullable on purpose:
 * the engine is a separate deploy and may add or drop fields at any time.
 */
export interface EngineHealth {
  accounts_cache_age?: number | null
  assets_cache_age?: number | null
  /**
   * One key per venue the engine is trading (its `BINANCE_ABCD_EXCHANGES`),
   * each with that venue's cache ages. Absent from an older engine — read
   * that as unknown, never as "trades nothing".
   */
  exchanges?: Record<
    string,
    { accounts_cache_age?: number | null; assets_cache_age?: number | null } | null
  > | null
  metrics?: EngineMetrics | null
  pollers?: string[] | null
  /** Timestamp (epoch or preformatted string) while rate limited, else null. */
  rate_limited_until?: string | number | null
}

/** GET /admin/engine/status — systemd state + proxied engine health. */
export interface AdminEngineStatus {
  service: string
  /** false on local dev (no systemd) — restart + logs are hidden then. */
  available: boolean
  state: EngineState | null
  active_since: string | null
  /** null when the engine itself is unreachable. */
  health: EngineHealth | null
  /** Human note from the backend when something is off. */
  message: string | null
}

/**
 * One account the exchange is refusing. `error_reason` is our classification
 * of the exchange's code — IP_OR_PERMISSION is the common one (the key's
 * allow-list does not include our server).
 */
export interface KeyIssueAccount {
  id: number
  /** Which exchange's table the row lives in — the recheck is addressed by both. */
  exchange: ExchangeKind
  name: string
  uni_id: string
  /** First 6 and last 4 characters only — enough to find it on Binance. */
  api_key_hint: string
  owner_name: string | null
  owner_email: string | null
  owner_status: string | null
  demo: boolean
  enabled: boolean
  balance: number | null
  error_code: string | null
  error_reason: string | null
  error_message: string | null
  blocked_at: string | null
  checked_at: string | null
  grace_ends_at: string | null
  /** Days until the automatic disconnect; ≤0 means the sweep is due. */
  days_left: number | null
}

/** GET /admin/engine/key-issues */
export interface KeyIssuesData {
  graceDays: number
  serverIp: string | null
  accounts: KeyIssueAccount[]
}

/** POST /admin/engine/key-issues/{id}/recheck */
export interface KeyRecheckResult {
  success: boolean
  status?: string
  /** True when the exchange accepted the key this time. */
  cleared?: boolean
  message: string
}

/* ============ API-key inventory (/admin/api-keys) ============ */

/** The owner block joined onto every API-key row. */
export interface ApiKeyOwner {
  uni_id: string | null
  name: string | null
  email: string | null
  status: UserStatus | null
  type: UserRole | null
}

/**
 * One exchange account as the admin inventory sees it. Soft-deleted accounts
 * are included (`deleted_at` set) — the page is a history, not just a roster.
 */
export interface AdminApiKey {
  id: number
  /** Which exchange's table the row lives in — every write is addressed by both. */
  exchange: ExchangeKind
  name: string
  /** First 6 + last 4 characters. The full key never leaves the server. */
  api_key_hint: string
  demo: boolean
  enabled: boolean
  is_sandbox: boolean
  balance: number | null
  unrealized_pnl: number | null
  currency_type: string | null
  key_status: string
  /** True when the exchange is refusing these credentials from our server. */
  key_blocked: boolean
  error_code: string | null
  error_reason: string | null
  error_message: string | null
  blocked_at: string | null
  checked_at: string | null
  grace_ends_at: string | null
  /** Days until the automatic disconnect; ≤0 means the sweep is due. */
  days_left: number | null
  created_at: string | null
  deleted_at: string | null
  owner: ApiKeyOwner
  /** What a permanent delete would take with it. */
  usage: ApiKeyUsage
  /** True when this row may be erased from the database. */
  purgeable: boolean
  /** Why it may not be — null when `purgeable`. */
  purge_blocked_reason: string | null
}

/** Rows attached to one API key, counted server-side. */
export interface ApiKeyUsage {
  trades: number
  positions: number
  transactions: number
  invoices: number
  /**
   * Real-money closed trades in a month later than the account's latest
   * invoice (or any, when it has none) — what a hand-billed invoice is
   * computed from, so the purge refuses (UNINVOICED_TRADES) while they exist.
   */
  uninvoiced_trades: number
  /** The months those trades fall in, `YYYY-MM`. */
  uninvoiced_months: string[]
}

/** DELETE /admin/api-keys/{id}/purge — what the hard delete removed. */
export interface PurgeKeyResult {
  message: string
  removed: { trades: number; positions: number; transactions: number }
}

/** The chip counts, computed server-side so every consumer agrees. */
export interface AdminApiKeyCounts {
  all: number
  connected: number
  faulty: number
  disabled: number
  disconnected: number
  sandbox: number
}

/** GET /admin/api-keys */
export interface AdminApiKeysData {
  graceDays: number
  serverIp: string | null
  counts: AdminApiKeyCounts
  keys: AdminApiKey[]
}

/** Body of PUT /admin/api-keys/{id} — key/secret/demo are not editable. */
export interface AdminApiKeyUpdateInput {
  name?: string
  enabled?: boolean
}

/** POST /admin/api-keys/bulk-delete */
export interface BulkKeyDeleteResult {
  deleted: number
  /** Ids that were already disconnected, or no longer exist. */
  skipped: number
  message: string
}

/** GET /admin/engine/logs — journal lines, oldest → newest. */
export interface EngineLogsData {
  available: boolean
  lines: string[]
}

/** POST /admin/engine/restart. */
export interface EngineRestartResult {
  state: EngineState | null
}

/* ============ recap previews (/admin/engine/reports/preview) ============ */

export type RecapKind = 'daily' | 'weekly' | 'monthly'

/**
 * Which day a preview is rendered "as of": an ISO date, or `yesterday`, which
 * the ENGINE resolves in the report timezone — the browser's clock must never
 * decide which calendar day that is.
 */
export type RecapPreviewDay = string | 'yesterday' | null

export interface RecapPreviewMessage {
  /** Plain text for the page (Telegram markup stripped). */
  text: string
  /** The exact Telegram HTML that was sent. */
  html: string
}

export interface RecapPreviewResult {
  kind: RecapKind
  /** The resolved day (ISO) the recap was rendered for; null = "now". */
  on: string | null
  /** false when the engine has no Telegram configured — rendered only, nothing sent. */
  telegram: boolean
  /** One per exchange with a published track record. Empty = nothing to show. */
  messages: RecapPreviewMessage[]
}

/* ============ database browser (/admin/database/*) ============ */

/** Scalar as it arrives from a MySQL row over JSON. */
export type DbValue = string | number | boolean | null

export type DbRow = Record<string, DbValue>

export type SqlKind = 'read' | 'write'

/** GET /admin/database/tables — one entry per table in the API's own schema. */
export interface DatabaseTable {
  name: string
  rows: number
  size_bytes: number | null
  engine: string | null
  comment: string | null
}

export interface DatabaseTablesData {
  database: string
  driver: string
  tables: DatabaseTable[]
}

/** A column as the server describes it (Schema::getColumns shape, verbatim). */
export interface DatabaseColumn {
  name: string
  /** Bare type, e.g. `varchar`. */
  type_name: string
  /** Full declaration, e.g. `varchar(36)`. */
  type: string
  collation: string | null
  nullable: boolean
  default: string | null
  auto_increment: boolean
  comment: string | null
  /** Non-null when the column is generated (and therefore not writable). */
  generation: { type: string; expression: string | null } | null
}

export interface DatabaseIndex {
  name: string
  columns: string[]
  type: string | null
  unique: boolean
  primary: boolean
}

export interface DatabaseForeignKey {
  name: string
  columns: string[]
  foreign_schema: string | null
  foreign_table: string
  foreign_columns: string[]
  on_update: string | null
  on_delete: string | null
}

/** Shape shared by the structure and rows endpoints so the UI has one contract. */
export interface DatabaseTableMeta {
  columns: DatabaseColumn[]
  /** Primary key (or a NOT NULL unique fallback). Empty = row editing disabled. */
  key_columns: string[]
  editable: boolean
  /** Values hidden server-side; submitting the mask back is refused. */
  masked_columns: string[]
  binary_columns: string[]
  /** Key, auto-increment and generated columns — never writable. */
  immutable_columns: string[]
}

/** GET /admin/database/tables/{table}/structure. */
export interface TableStructure extends DatabaseTableMeta {
  table: string
  indexes: DatabaseIndex[]
  foreign_keys: DatabaseForeignKey[]
}

export interface TableRowsParams {
  page?: number
  per_page?: number
  sort?: string
  direction?: 'asc' | 'desc'
  search?: string
}

/** GET /admin/database/tables/{table}/rows — hand-rolled paging envelope. */
export interface TableRowsData extends DatabaseTableMeta {
  table: string
  rows: DbRow[]
  page: number
  per_page: number
  total: number
  sort: string | null
  direction: 'asc' | 'desc'
}

/** POST /admin/database/query — the gated SQL console. */
export interface SqlQueryInput {
  sql: string
  /** Re-post an UPDATE/DELETE that has no WHERE clause after confirming. */
  confirm_unfiltered?: boolean
}

export interface SqlQueryResult {
  kind: SqlKind
  /** The normalized statement the server actually ran. */
  statement: string
  columns: string[]
  rows: DbRow[]
  /** Row count for writes; null for reads. */
  affected: number | null
  row_count: number
  truncated: boolean
  duration_ms: number
}

/** POST /admin/cache/clear — server-side cache flush result. */
export interface CacheClearResult {
  success: boolean
  /** Artisan commands that ran, e.g. ['optimize:clear', 'config:cache']. */
  cleared: string[]
  failed: string[]
  engine: {
    /** e.g. ['refresh-accounts', 'refresh-assets'] */
    refreshed: string[]
    error: string | null
  }
}

/* ── Admin → Crypto Transfers ─────────────────────────────────────────── */

/**
 * One incoming USDT-TRC20 transfer. Row fields stay snake_case, matching
 * {@link AdminApiKey} — admin services camelCase the envelope and pass rows
 * through as the API shaped them.
 */
export interface AdminTronTransfer {
  id: number
  network: string
  tx_hash: string
  explorer_url: string
  from_address: string
  to_address: string
  contract_address: string
  /** Server-computed: is this our token, or something that merely says it is? */
  contract_trusted: boolean
  token_symbol_reported: string | null
  amount: string | null
  amount_usd: number | null
  value_raw: string
  block_timestamp: number
  seen_at: string | null
  confirmed: boolean
  status: 'unmatched' | 'settled' | 'ignored' | 'rejected'
  reject_reason: string | null
  intent_id: number | null
  invoice_id: number | null
  settled_by: string | null
  settled_at: string | null
  note: string | null
  /** Server-computed, and re-checked when the action arrives. */
  attributable: boolean
  attribution_blocked_reason: string | null
  suggestions: AdminTronSuggestion[]
  /** Invoices whose pay sheet asks for this payment's TXID (it was held). */
  candidate_invoice_ids: number[]
  /** Customers who pasted this payment's TXID, oldest first. */
  claims: AdminTronClaim[]
  /** An unresolved "two customers claim this payment" row exists. */
  disputed: boolean
  /** A customer's TXID claim on this unplaced payment is waiting for a person. */
  held?: boolean
}

/**
 * A customer saying "that payment is mine" with its transaction ID.
 * `accepted` settled their invoice; `disputed` means the payment was already
 * on `against_invoice_id` — one of the two is wrong, a human decides. `held`
 * settled nothing: the payment was never matched to that invoice, so a person
 * places it by hand or closes the claim.
 */
export interface AdminTronClaim {
  id: number
  invoice_id: number
  user_id: string
  outcome: 'accepted' | 'disputed' | 'held'
  against_invoice_id: number | null
  created_at: string | null
  resolved_at: string | null
  resolved_by: string | null
  resolution_note: string | null
  owner: { uni_id: string; name: string | null; email: string | null } | null
}

/**
 * An invoice this transfer plausibly pays — usually one whose reservation has
 * since expired, i.e. someone paid late. A hint for a human, never an
 * auto-settle.
 */
export interface AdminTronSuggestion {
  invoice_id: number
  intent_id: number
  intent_status: string
  expected: string
  expected_usd: number
  delta_usd: number
  invoice_status: string | null
  user_id: string
  why: string
  owner: { uni_id: string; name: string | null; email: string | null } | null
}

export interface AdminTronNetwork {
  name: string
  configured: boolean
  address: string | null
  address_valid: boolean
  contract_valid: boolean
  label: string
  last_scan_at: string | null
  /** The watcher has not run recently — payments are arriving unnoticed. */
  scan_stale: boolean
  /**
   * The stall a fresh scan can hide: the most recent completed scan ran out
   * of its page budget inside the overlap window, so the cursor is not
   * advancing and anything newer is unreachable. ISO-8601 when stuck, null
   * once a scan makes progress again.
   */
  budget_exhausted_at: string | null
  last_transfer_at: string | null
}

/** Body of POST /admin/tron-transfers/{id}/attribute. */
export interface AdminTronAttributeRequest {
  invoice_id: number
  /**
   * Override the watcher's tolerance band. Omitted on the first try; sent as
   * `true` only after an admin has seen the AMOUNT_MISMATCH figures and
   * confirmed — wrong amounts are what manual attribution exists for.
   */
  accept_amount?: boolean
}

/**
 * 422 `AMOUNT_MISMATCH` on attribute — the amount is outside the matcher's
 * band (shortfall max($1, 1%), overpay 5%). A CONFIRM step, not a refusal:
 * re-posting with `accept_amount: true` settles it.
 */
export interface AdminTronAmountMismatch {
  error_code: 'AMOUNT_MISMATCH'
  message: string
  /** What the invoice is owed, in USD. */
  expected_usd: number
  /** What arrived on chain, in USDT. */
  received_usdt: number
  /** received − expected, signed: negative when short, positive when over. */
  difference: number
  direction: 'short' | 'over'
}

/**
 * 422 `NETWORK_MISMATCH` on attribute — final. A testnet transfer must never
 * settle a customer's real invoice, nor the reverse.
 */
export interface AdminTronNetworkMismatch {
  error_code: 'NETWORK_MISMATCH'
  message: string
  transfer_network: string
  invoice_network: string
}

export interface AdminTronCounts {
  all: number
  unmatched: number
  settled: number
  ignored: number
  rejected: number
  /** Transfers with an open dispute — a filter, not a status. */
  disputed: number
  /** Transfers with a claim waiting for a person — also a filter. */
  claimed?: number
}

export interface AdminTronTransfersData {
  networks: AdminTronNetwork[]
  counts: AdminTronCounts
  transfers: AdminTronTransfer[]
}

/** What Binance says about a coin: listed, its order minimums and the mark price. */
export interface BinanceCoinRules {
  listed: boolean
  status: string | null
  price: number | null
  step_size: string | null
  /** Smallest quantity of one MARKET order (the stricter of LOT_SIZE / MARKET_LOT_SIZE). */
  min_qty: number | null
  /** Smallest order value in USDT. */
  min_notional: number | null
}

/** GET /admin/assets/binance-check — the asset form's Binance check. */
export interface BinanceSizingCheckData {
  ticker: string
  symbol: string
  /** null when Binance could not be reached (see binance_error). */
  binance: BinanceCoinRules | null
  binance_error: string | null
  /** The smallest account the engine would open a position on (deposit gate passed, key working). */
  accounts: {
    count: number
    smallest_balance: number | null
    smallest_name: string | null
    /** No live account qualifies, so these are demo accounts. */
    demo_only: boolean
  }
  /** The leverage signals carry: this coin's latest main-feed signal, else any coin's, else any feed's. */
  leverage: { value: number | null; source: 'coin' | 'exchange' | 'any_feed' | null }
  min_deposit: number
  checked_at: string
}

/** One real-money account's full stack under a proposed size (POST /admin/assets/position-limit). */
export interface PositionLimitAccount {
  name: string | null
  is_master: boolean
  balance: number
  entry_qty: number
  entry_usd: number | null
  full_qty: number
  full_usd: number | null
  /** The full stack is above Binance's limit at this leverage: later entries are refused (-2027). */
  over: boolean
  /** full_usd ÷ the limit, in %. */
  used_pct: number | null
}

/** POST /admin/assets/position-limit — a proposed size vs Binance's position limit, from the engine. */
export interface PositionLimitData {
  ticker: string
  mark_price: number | null
  leverage: number | null
  /** No leverage was proposed; the engine's default was assumed. */
  leverage_assumed: boolean
  /** The highest leverage Binance allows on the coin at all. */
  max_leverage: number | null
  /** The largest position Binance accepts at `leverage`; null when the leverage is not allowed. */
  cap_usd: number | null
  /** false = Binance refuses this leverage on the coin (every entry fails). */
  leverage_allowed: boolean | null
  brackets: { leverage: number; floor_usd: number; cap_usd: number }[]
  entries: number
  /** Biggest balance first. */
  accounts: PositionLimitAccount[]
  over_count: number
  /** The balance at which a full stack reaches the limit at today's price (0 = even the smallest account is over). */
  safe_balance: number | null
  /** How far the price can rise before the biggest account's full stack reaches the limit, in %. */
  price_headroom_pct: number | null
}
