import { coinKey, displaySymbol } from './chart'

export { coinKey }

/**
 * The trader dashboard's coin filter (2026-12-15): which coins every trade
 * figure on /dashboard is narrowed to. Kept in the URL as
 * `?coins=LTCUSDT,RENDERUSDT` so a reload or a shared link shows the same view;
 * empty = every coin. The API matches keys the same way
 * (UserStatsService::coinKey), so LTC_USDT on MEXC and LTCUSDT on Binance are
 * one coin.
 */

/** `?coins=` → distinct keys, in the order given. */
export function parseCoins(raw: string | null): string[] {
  if (!raw) return []
  const out: string[] = []
  for (const part of raw.split(',')) {
    const k = coinKey(part)
    if (k && !out.includes(k)) out.push(k)
  }
  return out
}

/** Keys → the `?coins=` value; null when nothing is picked (drop the param). */
export function serializeCoins(coins: string[]): string | null {
  return coins.length > 0 ? coins.join(',') : null
}

/** Adds the coin, or removes it when it is already picked. */
export function toggleCoin(coins: string[], key: string): string[] {
  return coins.includes(key) ? coins.filter((c) => c !== key) : [...coins, key]
}

/** "LTC" for LTCUSDT / LTC_USDT — the coin without its quote. */
export function coinName(symbol: string): string {
  return displaySymbol(symbol).split('/')[0] || symbol
}

/** "LTC", "LTC and RENDER", "LTC, RENDER and SANTOS", "4 coins". */
export function coinsLabel(coins: string[]): string {
  const names = coins.map(coinName)
  if (names.length === 0) return 'Every coin'
  if (names.length === 1) return names[0]
  if (names.length <= 3) return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
  return `${names.length} coins`
}

/** The query string part, `coins=…`, or '' when every coin is in view. */
export function coinsParam(coins: string[] | undefined): string {
  return coins && coins.length > 0 ? `coins=${encodeURIComponent(coins.join(','))}` : ''
}
