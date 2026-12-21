/**
 * "Is this coin trading — and if not, why" (the user, 2026-12-21: "something
 * to know if it is not trading, like it is turned off"). The API decides the
 * state (`GET /admin/assets/trading-status`, `Assets\CoinTradingStatus`);
 * this file only words it, so Trading Assets, a user's Performance Analytics
 * and the Strategies pages say the same thing.
 *
 * "Not trading" means NO NEW TRADES: an open position still closes, except on
 * an exchange the bot is not trading at all (`venue_off`), where nothing runs.
 */
import { EXCHANGE_META } from '../components/exchanges/meta'
import { coinKey } from './chart'
import { feedsLabel, feedsOf, type SignalFeed } from './assetFeeds'
import type { ExchangeKind } from '../types/exchanges'

export type CoinTradingState = 'trading' | 'off' | 'killed' | 'feed_only' | 'venue_off' | 'not_added'

export interface CoinTradingVenue {
  exchange: string
  state: CoinTradingState
}

export interface CoinTrading {
  trading: boolean
  state: CoinTradingState
  /** Who may open trades on a trading coin; null = everyone. */
  only_feeds: SignalFeed[] | null
  /** The kill switch's own sentence, when it tripped. */
  killed_reason: string | null
  venues: CoinTradingVenue[]
}

export interface CoinTradingStatus {
  /** The person's feed when one was named; null = judged for anyone. */
  feed: SignalFeed | null
  venues: string[]
  /** The exchanges the bot trades (its /health); null = it did not answer. */
  engine_venues: string[] | null
  /** By coin key (LTCUSDT = LTC_USDT). */
  coins: Record<string, CoinTrading>
  rows: { asset_id: number; exchange: string | null; coin: string; state: CoinTradingState }[]
}

/** The API's answer as the page holds it (feeds in house order). */
export function normalizeCoinTrading(raw: CoinTradingStatus): CoinTradingStatus {
  const coins: Record<string, CoinTrading> = {}
  for (const [key, c] of Object.entries(raw.coins ?? {})) {
    coins[key] = { ...c, only_feeds: c.only_feeds == null ? null : (feedsOf(c.only_feeds) ?? null), venues: c.venues ?? [] }
  }
  return { ...raw, coins, rows: raw.rows ?? [] }
}

const venueName = (x: string | null | undefined): string =>
  x && x in EXCHANGE_META ? EXCHANGE_META[x as ExchangeKind].label : (x ?? 'this exchange')

/** Short words for a tag. */
export const NOT_TRADING_SHORT: Record<Exclude<CoinTradingState, 'trading'>, string> = {
  off: 'Switched off',
  killed: 'Kill switch',
  feed_only: 'Not for this account',
  venue_off: 'Exchange paused',
  not_added: 'Not set up',
}

/**
 * The one sentence a hover or a list line carries. `forPerson` = judged for a
 * named user (their feed and exchanges), so the wording can say "this account".
 */
export function notTradingSentence(
  state: Exclude<CoinTradingState, 'trading'>,
  opts: { killedReason?: string | null; exchange?: string | null; onlyFeeds?: SignalFeed[] | null } = {},
): string {
  switch (state) {
    case 'off':
      return 'Switched off on Trading Assets: no new trades until an admin turns it back on.'
    case 'killed':
      return `Stopped by the kill switch${opts.killedReason ? ` (${opts.killedReason.replace(/\.$/, '')})` : ''}. No new trades until an admin turns it back on.`
    case 'feed_only': {
      const who = feedsLabel(opts.onlyFeeds ?? null)
      return `${who ? `${who}: ` : ''}this account's signals on this coin are refused (Trading Assets → Who trades it).`
    }
    case 'venue_off':
      return `The bot is not trading ${venueName(opts.exchange)} right now: it opens and closes nothing there.`
    case 'not_added':
      return `Not on Trading Assets${opts.exchange ? ` for ${venueName(opts.exchange)}` : ''}, so its signals are refused.`
  }
}

/** The verdict for one coin; a coin the API does not know = not set up anywhere in view. */
export function coinVerdict(status: CoinTradingStatus | null | undefined, symbol: string): CoinTrading | null {
  if (!status) return null
  return (
    status.coins[coinKey(symbol)] ?? {
      trading: false,
      state: 'not_added',
      only_feeds: null,
      killed_reason: null,
      venues: [],
    }
  )
}

/** Tag words + hover for a coin that is NOT trading; null when it trades. */
export function notTradingInfo(
  verdict: CoinTrading | null,
): { short: string; sentence: string; state: Exclude<CoinTradingState, 'trading'> } | null {
  if (!verdict || verdict.trading || verdict.state === 'trading') return null
  const state = verdict.state
  const where = verdict.venues.find((v) => v.state === state)?.exchange ?? null
  return {
    state,
    short: NOT_TRADING_SHORT[state],
    sentence: notTradingSentence(state, { killedReason: verdict.killed_reason, exchange: where }),
  }
}

/** "Sub-master only" for a coin that trades for some feeds only; null otherwise. */
export function onlyFeedsNote(verdict: CoinTrading | null): string | null {
  return verdict?.trading ? feedsLabel(verdict.only_feeds) : null
}

/**
 * One Trading Assets card (one coin on one exchange), from what that page
 * already holds: the row and the venues the bot trades (`traded`, null =
 * the engine did not answer, so the venue is not judged). The same gates, in
 * the same order, as the API's CoinTradingStatus::rowState.
 */
export function assetRowTrading(
  asset: { enabled: boolean; killed_at: string | null; killed_reason: string | null },
  exchange: string | null,
  traded: ReadonlySet<string> | null,
): CoinTrading {
  const state: CoinTradingState =
    exchange === null
      ? 'not_added'
      : traded !== null && !traded.has(exchange)
        ? 'venue_off'
        : !asset.enabled
          ? asset.killed_at
            ? 'killed'
            : 'off'
          : 'trading'
  return {
    trading: state === 'trading',
    state,
    only_feeds: null,
    killed_reason: asset.killed_reason,
    venues: exchange ? [{ exchange, state }] : [],
  }
}
