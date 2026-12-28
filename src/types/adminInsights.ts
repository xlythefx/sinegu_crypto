import type { RiskAlert } from './riskAlerts'

/**
 * GET /admin/insights/* — the admin dashboard's tabs
 * (sinegutrade-api AdminInsightsController + App\Services\Admin\AdminInsights).
 * Customer figures exclude staff, demo, sandbox and SBXINV- scenario accounts.
 */
import type { ExchangeKind } from './exchanges'

export interface BlockedKeyRow {
  id: number
  exchange: ExchangeKind
  account: string
  uni_id: string
  owner: string
  demo: boolean
  /** Days until the daily sweep disconnects it; ≤0 = due on the next run. */
  days_left: number | null
}

/** A coin the kill switch has switched off for everyone (and nobody has turned back on yet). */
export interface KilledAssetRow {
  asset_id: number
  ticker: string
  broker: string | null
  /** The master's losses in a row that tripped it; null = not recorded. */
  losses: number | null
  /** UTC. */
  killed_at: string | null
  /** The server's own sentence, e.g. "The master lost 3 trades in a row on LTCUSDT." */
  reason: string | null
}

/** One invoice a CUSTOMER paid (card or crypto) — Overview → "Payments received". */
export interface RecentPaymentRow {
  invoice_id: number
  uni_id: string
  name: string | null
  exchange: ExchangeKind
  /** Billing month, YYYY-MM. */
  month_year: string
  /** What was received (falls back to the fee). */
  amount: number
  /** stripe | tron | coinsbuy | manual. */
  provider: string | null
  /** UTC ISO. */
  paid_at: string | null
}

export interface RecentPayments {
  count: number
  amount: number
  /** The window, in days (7). */
  days: number
  /** Newest first, at most 8. */
  latest: RecentPaymentRow[]
}

/** A trade closed on the exchange WITHOUT the bot (API CloseSource) in the last 7 days. */
export interface OutsideCloseRow {
  id: number
  exchange: ExchangeKind
  uni_id: string
  account_name: string | null
  demo: boolean
  symbol: string
  side: string
  /** After fees; null when the close carries no P&L yet. */
  realized_pnl: number | null
  /** UTC ISO. */
  closed_at: string | null
}

/**
 * Keys marked optional are ABSENT for a read-only collaborator (the API's
 * AdminInsightsController::LIMITED_HIDDEN_OVERVIEW_KEYS): billing and key
 * health are admin business.
 */
export interface OverviewInsights {
  attention: {
    blocked_keys?: BlockedKeyRow[]
    blocked_keys_count?: number
    pending_users: { uni_id: string; name: string; email: string; created_at: string | null }[]
    pending_users_count: number
    overdue_invoices?: { count: number; amount: number }
    unpaid_invoices?: { count: number; amount: number }
    /** On the network customers pay on only (a testnet rehearsal is never counted). */
    unmatched_transfers?: number
    /**
     * Invoices customers paid in the last 7 days, card and crypto alike.
     * Absent for a collaborator (billing) and on an API before 2026-11-11.
     */
    recent_payments?: RecentPayments
    /** Crypto payments two customers both say are theirs, not yet resolved. */
    disputed_payments?: number
    /** Transaction-ID claims waiting for a person to confirm (absent for a collaborator). */
    held_claims?: number
    /**
     * Coins currently switched off by the kill switch. Sent to every staff
     * role (collaborators included); optional only because an API that
     * predates the kill switch does not send it.
     */
    killed_assets?: KilledAssetRow[]
    /**
     * Open high-risk alerts, newest first (each was emailed when raised).
     * ABSENT for a collaborator (they name accounts) and on an older API.
     */
    risk_alerts?: RiskAlert[]
    signals_today: {
      signals: number
      with_problems: number
      filled: number
      skipped: number
      failed: number
      /** Engine skip reason (or "order failed") → accounts. */
      reasons: Record<string, number>
    }
    paused_for_payment?: number
    /**
     * Trades closed outside the bot in the last 7 days — informational (the
     * next signal treats that account as empty). Optional only because an API
     * from before 2026-10-14 does not send it.
     */
    outside_closes?: { count: number; latest: OutsideCloseRow[] }
  }
  headline: {
    /** null = no real master account on record. */
    master_balance: number | null
    master_today_pnl: number
    master_today_trades: number
    active_traders_today: number
    customers_live: number
    collected_this_month?: number
  }
}

export type FunnelKey = 'signed_up' | 'approved' | 'connected' | 'funded' | 'traded_7d'

export interface RankedUser {
  uni_id: string
  name: string
  value: number
}

/**
 * One account holder's month: P&L after fees (`pnl`) and before (`pnl_gross`),
 * and `pct` = each day's P&L over the capital that day started with, added
 * up (the analytics page's Period Return). Null when no capital is on record.
 */
export interface ProfitFigures {
  pnl: number
  pnl_gross: number
  fees: number
  pct: number | null
  trades: number
}

export interface ProfitRow extends ProfitFigures {
  uni_id: string
  name: string
}

/** A calendar month (UTC): every customer who closed a trade, best return first. */
export interface ProfitWindow {
  from: string
  to: string
  master: ProfitFigures | null
  customers: ProfitRow[]
}

export interface CustomerInsights {
  min_deposit: number
  funnel: { key: FunnelKey; count: number }[]
  active: { today: number; d7: number; d30: number }
  status: { pending: number; active: number; suspended: number }
  stopped_30d: { disconnected: number; disabled: number; key_blocked: number }
  signups_weekly: { week: string; signups: number }[]
  by_exchange: { exchange: ExchangeKind; live: number; demo: number; capital: number }[]
  top_capital: RankedUser[]
  profit: { this_month: ProfitWindow; last_month: ProfitWindow }
  most_missed_7d: { uni_id: string; name: string; missed: number; top_reason: string | null }[]
}

/** Live balances on connected accounts — the Money tab's and the Platform view's card. */
export interface UnderManagement {
  customers: number
  customer_accounts: number
  master: number
  /** Deposits/withdrawals of the accounts in scope, last 30 days. */
  deposits_30d: number
  withdrawals_30d: number
}

export interface MoneyInsights {
  monthly: { month: string; invoiced: number; collected: number; outstanding: number; count: number }[]
  totals: { invoiced: number; collected: number; outstanding: number }
  avg_days_to_pay: number | null
  /** Percent of paid invoices paid by their due date. */
  on_time_share: number | null
  overdue: {
    id: number
    uni_id: string
    name: string
    exchange: ExchangeKind
    month: string
    amount: number
    due_date: string | null
    days_late: number
  }[]
  under_management: UnderManagement
  transfers: { unmatched: number; ignored: number; settled: number }
  forecast: InvoiceForecast
}

/**
 * "Future invoice": the running month's REALIZED fee if it were billed now —
 * the invoice's own math (InvoiceService::computeForAccount), nothing written.
 */
export interface InvoiceForecast {
  /** YYYY-MM being forecast. */
  month: string
  as_of: string
  total: number
  realized_pnl: number
  billable_accounts: number
  accounts: {
    uni_id: string
    name: string
    account: string
    exchange: ExchangeKind
    realized_pnl: number
    /** The customer's realized fee percentage (e.g. 20). */
    rate: number
    hwm: number
    equity: number
    fee: number
    /** Small fees that would move to the next bill instead of being sent; null = none. */
    moves_on?: number | null
    /** below_hwm = a profitable month, but equity is not above the high-water mark.
     *  small = a fee, but under the smallest bill we send. */
    status: 'billable' | 'below_hwm' | 'no_profit' | 'small'
  }[]
  /** Customer accounts on a venue invoicing cannot read yet (MEXC, Bybit). */
  not_supported: { exchange: ExchangeKind; accounts: number }[]
}

export interface SystemInsights {
  venues: {
    exchange: ExchangeKind
    last_signal_at: string | null
    last_close_synced_at: string | null
    last_key_check_at: string | null
    signals_today: number
    failed_today: number
    keys_blocked_today: number
    errors_today: { message: string; count: number }[]
  }[]
  payment_watcher: {
    name: string
    label: string
    configured: boolean
    last_scan_at: string | null
    scan_stale: boolean
  }[]
}

export interface StrategyReliability {
  signals: number
  rejected: number
  /** Every targeted account filled. */
  full: number
  /** Some filled, some skipped or failed. */
  partial: number
  /** Nobody filled. */
  missed: number
  account_fills: number
  account_skips: number
  account_fails: number
  reasons: Record<string, number>
  last_signal_at: string | null
}

export interface CompareStats {
  win_rate: number | null
  pnl: number
}

export interface StrategyCompare {
  master: CompareStats & { trades: number }
  customers_avg: {
    customers: number
    win_rate: number | null
    participation: number | null
  }
  /** Lowest participation first — the customers furthest from the master. */
  customers: (CompareStats & {
    uni_id: string
    name: string
    trades: number
    /** Their trades as a share of the master's, capped at 100. */
    participation: number | null
  })[]
}

export interface StrategyInsights {
  reliability: Record<string, StrategyReliability>
  compare: Record<string, StrategyCompare>
}

/** Whose money the Overview's Platform view pools. */
export type PlatformScope = 'all' | 'customers' | 'master'

/** One realized-P&L window: after fees (`net`), before fees and the fees between. */
export interface PnlWindow {
  net: number
  gross: number
  fees: number
  trades: number
}

/** GET /admin/insights/platform?scope= — live real-money accounts pooled. */
export interface PlatformInsights {
  scope: PlatformScope
  under_management: UnderManagement & {
    balance: number
    unrealized: number
    equity: number
    by_exchange: { exchange: ExchangeKind; accounts: number; balance: number }[]
  }
  pnl: { today: PnlWindow; d7: PnlWindow; month: PnlWindow; all: PnlWindow }
  /** Percent of closes in profit after fees; null with no closes. */
  win_rate: number | null
  accounts_live: number
  owners: number
  traders_today: number
}
