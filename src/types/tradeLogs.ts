import type { ExchangeKind } from './exchanges'
import type { SignalFeed } from './feeds'
import type { TradeLogExecution } from './execution'

export type { SignalFeed }

export type TradeAction = 'BUY' | 'SELL' | 'EXIT_LONG' | 'EXIT_SHORT'
export type FanoutStatus = 'filled' | 'skipped' | 'failed'
/** The plain words for an action: which side of the market … */
export type TradeSideWord = 'LONG' | 'SHORT'
/** … and whether it opens (BUY / SELL) or closes (EXIT_*) a position. */
export type TradeKindWord = 'entry' | 'exit'

/** The closed trade an exit produced on one account (from its closed-trades table). */
export interface TradeLogClose {
  quantity: number
  entryPrice: number | null
  exitPrice: number | null
  /** After fees; null until the close has been synced. */
  realizedPnl: number | null
  exchangeFee: number | null
  closedAt: string | null
}

/**
 * The engine's balance-proportional sizing decision for one account, recorded
 * at signal time. Present on entries only — exits close whatever is open, and
 * a rejected signal never reaches an account.
 *
 * The rule: below `referenceBalance` every account gets exactly one `baseSize`.
 * Above it, coarse-step tickers (BTCUSDT) step in whole `baseSize` multiples
 * per reference block; everything else steps in tenths, floored.
 */
export interface SizingDecision {
  balance: number | null
  /**
   * Deposit gate. An account blocked by it carries only these two plus
   * `balance` — every other field stays null, so never assume a full block.
   */
  totalDeposit: number | null
  minDeposit: number | null
  baseSize: number | null
  referenceBalance: number | null
  coarseStep: boolean
  quantity: number | null
  sizeMultiple: number | null
  stacksNow: number | null
  maxIncrements: number | null
  /**
   * Streak sizing — null unless the asset had a ladder at signal time.
   * `streakRun` is signed (-3 = three losses in a row, +2 = two wins);
   * `streakKind`/`streakStep` name the step applied (step 0 = base size);
   * `streakSize` is the size the multiple was applied to; `streakKnown: false`
   * means the history read failed and base size was used.
   */
  streakRun: number | null
  streakKnown: boolean | null
  streakKind: 'loss' | 'win' | null
  streakStep: number | null
  streakSize: number | null
}

/**
 * The API's verdict on a skip or failure (SignalHealth): `normal` is how the
 * strategy works (nothing open to close, stack already full) and needs nobody;
 * `problem` means someone has to act (a refused key, a refused order).
 */
export type ReasonSeverity = 'normal' | 'problem'

/**
 * How the master account did on a signal. `absent` = the master was not in
 * the fan-out at all — on purpose for a close narrowed to chosen customers,
 * or on a venue the master has no account on — so it is not a fault.
 */
export type MasterOutcome = 'filled' | 'skipped' | 'failed' | 'absent'

/** Account-level list filter: signals with at least one account in it. */
export type TradeLogOutcome = 'filled' | 'skipped' | 'failed' | 'problem'

/** One account's outcome inside a signal's fan-out. */
export interface TradeLogDetail {
  account: string | null
  uniId: string | null
  userName: string | null
  status: FanoutStatus | null
  /** The raw engine text — always shown beside the label, never replaced by it. */
  reason: string | null
  error: string | null
  retryable: boolean | null
  quantity: number | null
  fillPrice: number | null
  closedQuantity: number | null
  /** Exits: the closed trade (entry → exit, P&L); null when not synced or not an exit. */
  close: TradeLogClose | null
  /** Entries: stack depth after this fill. Exits: increments taken off. */
  increment: number | null
  maxIncrements: number | null
  /**
   * Binance's position limit at the coin's leverage (engine, 2026-11-12): set
   * when an entry was shrunk to fit it (`shrunk`) or skipped at it.
   */
  limit: {
    shrunk: boolean
    capUsd: number | null
    leverage: number | null
    requestedQty: number | null
    openUsd: number | null
  } | null
  /**
   * The exchange refused the leverage the entry asked for, and it traded at a
   * lower one instead (engine, 2026-11-27: 15×, then 10×). `refused` is the
   * exchange's own answer. Null when the asked leverage was accepted.
   */
  leverageFallback: { asked: number | null; used: number; refused: string | null } | null
  /**
   * The exchange did not answer the entry order in time, and a look-up by the
   * order's own id found it filled (engine, 2026-12-04). `lateError` is what the
   * order call said. Null on an ordinary fill.
   */
  confirmedLate: { lateError: string | null } | null
  /**
   * When this account's order left, in ms from the signal reaching us
   * (engine, 2026-12-13). Null when no order was sent (a skip) or on older rows.
   */
  orderMs: number | null
  /** How long the signal first waited for the one ahead of it on the same coin; null when it did not. */
  queuedMs: number | null
  sizing: SizingDecision | null
  /** Stable reason key (`key_blocked`, `nothing_to_close`, …); null for a fill. */
  reasonKey: string | null
  /** Plain label for `reasonKey`, from the server. */
  reasonLabel: string | null
  severity: ReasonSeverity | null
  /** null = the engine sent no master flag on this row. */
  isMaster: boolean | null
  /** false only when account filters are on and this row is not one they found. */
  match: boolean
}

/** One re-run of a signal for the accounts that failed it, folded under it. */
export interface TradeLogRetry {
  id: number
  success: boolean
  filled: number
  failed: number
  skipped: number
  details: TradeLogDetail[]
  ts: string | null
}

/**
 * How the signal got from TradingView to the engine. TradingView gives up
 * after ~3 s and marks the alert "timed out" even when the request still
 * arrives and trades — this is the proof of what really happened.
 */
export interface TradeLogDelivery {
  /** When TradingView fired the alert (`{{timenow}}`); null when the alert does not send it. */
  sentAt: string | null
  /** When the engine received the webhook. */
  receivedAt: string
  /** receivedAt − sentAt; null without sentAt. */
  transitMs: number | null
  /** How long the engine took to answer. */
  ackMs: number | null
  /** Longer than TradingView waits — TradingView may show this alert as failed. */
  slow: boolean
  /**
   * When the first and the last account's orders left, in ms from receivedAt
   * (engine, 2026-12-13). Null when no order was sent, or on older rows.
   */
  firstOrderMs: number | null
  lastOrderMs: number | null
  /**
   * How long the signal waited for the one ahead of it on the same coin (the
   * bot runs one signal per coin at a time). Null when it did not wait.
   */
  queuedMs: number | null
}

/**
 * An account that FILLED an entry although its owner's role does not belong
 * to that signal's feed — e.g. a customer filled on the sub-master feed. The
 * feeds are meant to be disjoint, so every one of these is a high-risk alarm.
 */
export interface TradeLogBreach {
  uniId: string
  owner: string | null
  role: string | null
  account: string | null
  /** The feed the owner's role belongs to. */
  expectedFeed: SignalFeed
}

/** One append-only row per signal the engine processed. */
export interface TradeLogRow {
  kind: 'signal'
  id: number
  exchange: ExchangeKind
  /** Main, test or sub-master feed; an API older than the test feed sends none = main. */
  feed: SignalFeed
  /** Accounts that filled although they belong to another feed; null = clean. */
  breach: TradeLogBreach[] | null
  action: TradeAction
  side: TradeSideWord
  type: TradeKindWord
  ticker: string
  success: boolean
  price: number | null
  strategy: string | null
  leverage: number | null
  category: string | null
  targetCount: number
  filled: number
  failed: number
  skipped: number
  details: TradeLogDetail[]
  ts: string | null
  /** null = the engine sent no master flag on this signal. */
  master: MasterOutcome | null
  /** Account outcomes the API calls a problem. */
  problems: number
  /** Account outcomes that are skips by design. */
  normalSkips: number
  /** Re-runs of this signal, oldest first. */
  retries: TradeLogRetry[]
  /** null = no timing recorded (signals before 25 Oct 2026, an older engine). */
  delivery: TradeLogDelivery | null
  /**
   * The signal's price against the market when it arrived and the master's
   * fill, plus each account's own fill (2026-12-13). null until the fills
   * are in, on demo-only signals, and from an older API.
   */
  execution: TradeLogExecution | null
}

/**
 * A position closed on the exchange WITHOUT the bot — the customer by hand,
 * their own take-profit / stop-loss, a liquidation. Not a signal: it sits in
 * the same timeline so the story of a position reads in order, but never
 * counts in the signal figures.
 */
export interface OutsideCloseRow {
  kind: 'outside_close'
  /** "outside-{exchange}-{id}" — unique across the timeline. */
  id: string
  exchange: ExchangeKind
  ticker: string
  side: TradeSideWord
  type: 'exit'
  account: string | null
  uniId: string | null
  userName: string | null
  demo: boolean
  quantity: number
  entryPrice: number | null
  exitPrice: number | null
  realizedPnl: number | null
  exchangeFee: number | null
  ts: string | null
}

/** One line of the timeline. */
export type TradeLogItem = TradeLogRow | OutsideCloseRow

export interface TradeLogSummary {
  signals: number
  cleanSignals: number
  filled: number
  failed: number
  skipped: number
  /** Account outcomes in the filtered window that need someone. */
  problemAccounts: number
  /** Account outcomes in the filtered window that are skips by design. */
  normalSkips: number
  /** Closes made outside the bot in the filtered view (not signals). */
  outsideCloses: number
}

/** One reason the filtered window holds, with how many account outcomes carry it. */
export interface ReasonCount {
  key: string
  label: string
  severity: ReasonSeverity
  count: number
}

export interface TradeLogFilters {
  exchange?: string
  /** 'main' | 'test' | 'submaster' — which webhook the signal came in on (both endpoints). */
  feed?: string
  /** 'long' | 'short' */
  side?: string
  /** 'entry' | 'exit' */
  type?: string
  /** 'all' (default) | 'signals' | 'outside' — the list only. */
  source?: string
  action?: string
  ticker?: string
  category?: string
  strategy?: string
  /** 'success' = clean signals only, 'problem' = anything that did not fill cleanly. */
  result?: string
  /** 'slow' = took longer to arrive and be answered than TradingView waits. */
  delivery?: string
  from?: string
  to?: string
  /** Account-level filters — the list endpoint only. */
  outcome?: TradeLogOutcome | 'all'
  reason?: string
  /** Matched against the account name and its owner's name. */
  account?: string
  limit?: number
  offset?: number
}

export interface TradeLogsData {
  logs: TradeLogItem[]
  summary: TradeLogSummary
  pagination: { limit: number; offset: number; total: number }
  /** Distinct values across the whole table — drives the filter selects. */
  options: { tickers: string[]; exchanges: string[]; strategies: string[]; reasons: ReasonCount[] }
}

/**
 * One problem grouped by cause: a reason on one account (or, for a rejected
 * signal, a reason on one coin — `account` is null and `tickers` names it).
 */
export interface SignalIssue {
  key: string
  reasonKey: string
  label: string
  severity: ReasonSeverity
  account: string | null
  uniId: string | null
  userName: string | null
  isMaster: boolean
  exchange: ExchangeKind | null
  tickers: string[]
  count: number
  firstAt: string | null
  lastAt: string | null
  lastMessage: string | null
  /** Where to fix it, when there is a page for that. */
  fix: { label: string; href: string } | null
}

export type SignalHealthStatus = 'healthy' | 'normal' | 'attention' | 'quiet'

/** The banner: how the last `hours` of signals went, whatever the page filters. */
export interface SignalHealth {
  status: SignalHealthStatus
  hours: number
  signals: number
  filled: number
  normalSkips: number
  problems: number
  /** Signals where the master was in the fan-out and did not trade, for a problem reason. */
  masterMissed: number
  /** Signals that filled accounts outside their feed (high risk) — any feed. */
  breaches: number
  lastSignalAt: string | null
  /** The top five; `issuesTotal` says how many there are. */
  issues: SignalIssue[]
  issuesTotal: number
}

export interface TradeLogIssuesData {
  signals: number
  issues: SignalIssue[]
  /** Normal skips in the same window, by reason — shown, never alarming. */
  normal: ReasonCount[]
}
