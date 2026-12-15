import { apiFetch } from './api'
import { exchangeQuery, type ExchangeFilter } from '../context/ExchangeFilterContext'
import { coinsParam } from '../lib/dashboardCoins'
import type {
  AssetPerformanceData,
  DailyPnlMap,
  DashboardSummary,
  OpenPosition,
  PastPosition,
} from '../types/dashboard'

// Every read takes the top-bar exchange filter: omitted / 'all' pools every
// connected exchange, a venue narrows the API's queries to that venue's own
// tables. All three venues have tables since 2026-09-24; the API still answers
// 400 for a name it does not know, which the pills never offer.

/** `?exchange=…&coins=…` — the top-bar venue plus the dashboard's coin filter. */
function dashboardQuery(exchange: ExchangeFilter, coins?: string[]): string {
  const venue = exchangeQuery(exchange)
  const coin = coinsParam(coins)
  if (!coin) return venue
  return venue ? `${venue}&${coin}` : `?${coin}`
}

export async function getDashboardSummary(
  exchange: ExchangeFilter = 'all',
  coins?: string[],
): Promise<DashboardSummary> {
  const res = await apiFetch<{ success: boolean; summary: DashboardSummary }>(
    `/dashboard/summary${dashboardQuery(exchange, coins)}`,
    { auth: true },
  )
  // PHP serializes an empty keyed collection as [] — normalize to an object
  if (Array.isArray(res.summary.daily_pnl)) res.summary.daily_pnl = {}
  return res.summary
}

export async function getDashboardDailyPnl(
  exchange: ExchangeFilter = 'all',
  coins?: string[],
): Promise<DailyPnlMap> {
  const res = await apiFetch<{ success: boolean; days: DailyPnlMap }>(
    `/dashboard/daily-pnl${dashboardQuery(exchange, coins)}`,
    { auth: true },
  )
  // PHP serializes an empty map as [] — normalize to an object
  return Array.isArray(res.days) ? {} : res.days
}

export async function getAssetPerformance(
  exchange: ExchangeFilter = 'all',
): Promise<AssetPerformanceData> {
  const res = await apiFetch<
    { success: boolean } & AssetPerformanceData
  >(`/dashboard/asset-performance${exchangeQuery(exchange)}`, { auth: true })
  return { balance: res.balance, assets: res.assets }
}

/** Open positions across every connected exchange (each row says which). */
export async function getOpenPositions(
  exchange: ExchangeFilter = 'all',
): Promise<OpenPosition[]> {
  const res = await apiFetch<{ success: boolean; positions: OpenPosition[] }>(
    `/binance/positions${exchangeQuery(exchange)}`,
    { auth: true },
  )
  return res.positions
}

/** Closed trades across every connected exchange, newest first. */
export async function getPastPositions(
  exchange: ExchangeFilter = 'all',
): Promise<PastPosition[]> {
  const res = await apiFetch<{ success: boolean; positions: PastPosition[] }>(
    `/binance/past-positions${exchangeQuery(exchange)}`,
    { auth: true },
  )
  return res.positions
}

/**
 * POST /user/positions/refresh — a TESTER's "Fetch": the engine reads the
 * caller's own connected accounts (balance + open positions) from the
 * exchange now instead of at the next poller tick. 403 for any other role,
 * 429 REFRESH_COOLDOWN inside 15 s (`retry_after` in the payload), 503 when
 * the engine did not answer.
 */
export async function refreshMyPositions(): Promise<{ accounts: number; message: string }> {
  const { accounts, message } = await apiFetch<{ success: boolean; accounts: number; message: string }>(
    '/user/positions/refresh',
    { method: 'POST', auth: true },
  )
  return { accounts, message }
}
