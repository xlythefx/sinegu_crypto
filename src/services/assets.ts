import { apiFetch } from './api'
import type { TradableAsset } from '../types/assets'
import { normalizeMyCoinTrading, type CoinTradingStatus } from '../lib/coinTrading'

/** Enabled assets the bot trades. Sizing is never part of this payload. */
export async function getTradableAssets(): Promise<TradableAsset[]> {
  const res = await apiFetch<{ success: boolean; assets: TradableAsset[] }>(
    '/assets',
    { auth: true },
  )
  return res.assets
}

/**
 * The signed-in trader's own coins: which take no new trade right now, and
 * why, in their words (`GET /assets/trading-status`). Under the top-bar
 * exchange pill, like the dashboard.
 */
export async function getMyCoinTrading(exchange: string = 'all'): Promise<CoinTradingStatus> {
  const qs = exchange && exchange !== 'all' ? `?exchange=${encodeURIComponent(exchange)}` : ''
  const res = await apiFetch<{ success: boolean } & Parameters<typeof normalizeMyCoinTrading>[0]>(
    `/assets/trading-status${qs}`,
    { auth: true },
  )
  return normalizeMyCoinTrading(res)
}
