import { displaySymbol } from './chart'

/**
 * Logos that ship in public/, by coin. A coin with no picture of its own
 * (`assets.asset_image` empty) uses this one, so LTC looks the same on
 * Binance, Bybit and MEXC even when only one of its rows had a logo uploaded.
 */
const COIN_LOGOS: Record<string, string> = {
  LTC: '/litecoin-logo.jpg',
  RENDER: '/render-logo.jpg',
  ATOM: '/atom-logo.png',
  BNB: '/bnb-logo.png',
  BTC: '/bitcoin-logo.png',
}

/** The coin part of a ticker: `LTCUSDT` → `LTC`. */
export function coinOf(ticker: string): string {
  return (displaySymbol(ticker).split('/')[0] || ticker).toUpperCase()
}

/** The coin's own picture if it has one, else the built-in logo, else null. */
export function coinLogo(ticker: string, image: string | null | undefined): string | null {
  return image || COIN_LOGOS[coinOf(ticker)] || null
}
