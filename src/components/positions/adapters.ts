import { displaySymbol } from '../../lib/chart'
import { fmtDateTime } from '../../lib/format'
import { closedTradeSide, openPositionSide } from '../../lib/tradeSide'
import type { OpenPosition, PastPosition } from '../../types/dashboard'
import type { ExchangeKind } from '../../types/exchanges'
import { EXCHANGE_META } from '../exchanges/meta'
import type { ActivePosition, ClosedTrade, Exchange } from './types'
import { strategyKey } from '../../lib/tradeScope'

const num = (v: string | null): number => (v === null ? 0 : Number(v))
/** A price that may not be recorded — null (or a missing field) stays null,
 *  never $0 and never NaN. */
const price = (v: string | null | undefined): number | null => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** The venue label for a row; rows from an API that predates the `exchange`
 *  column are Binance rows. */
function exchangeLabel(exchange: ExchangeKind | undefined): Exchange {
  return EXCHANGE_META[exchange ?? 'binance'].label as Exchange
}

/** API open position → the Active Positions table row shape. */
export function toActivePosition(p: OpenPosition): ActivePosition {
  const upnl = num(p.unrealized_profit)
  const notional = Math.abs(num(p.notional))
  const amt = num(p.position_amt)
  return {
    ticker: displaySymbol(p.symbol),
    side: openPositionSide(p.position_side, amt),
    qty: amt,
    entryPrice: price(p.entry_price),
    markPrice: price(p.mark_price),
    exchange: exchangeLabel(p.exchange),
    unrealizedPnl: upnl,
    pnlPct: notional > 0 ? (upnl / notional) * 100 : 0,
    strategy: p.strategy ?? null,
  }
}

/** API closed position → the Closed Positions table row shape.
 *
 *  `realized_pnl` already arrives net of the exchange's commission, so the row
 *  reads the same as the trade does in the customer's Binance app. `fee` is
 *  carried alongside only to show what came out — never to subtract again. */
export function toClosedTrade(p: PastPosition): ClosedTrade {
  const pnl = num(p.realized_pnl)
  return {
    ticker: displaySymbol(p.symbol),
    side: closedTradeSide(p.position_side, p.side),
    qty: num(p.position_amt),
    entryPrice: price(p.entry_price),
    exitPrice: price(p.exit_price),
    // "Untagged", the word every other screen and filter uses (it said
    // "Manual"; an empty tag also read blank and made a blank filter option).
    strategy: strategyKey(p.strategy),
    exchange: exchangeLabel(p.exchange),
    pnl,
    pending: p.realized_pnl === null,
    // What the trade added to its day's % (the API's; null = no balance on record).
    pnlPct: p.pct ?? null,
    pnlPctGross: p.pct_gross ?? null,
    fee: p.exchange_fee === null ? null : num(p.exchange_fee),
    feeSource: p.fee_source,
    positions: 1,
    closedAt: fmtDateTime(p.closed_at),
    closedDay: p.closed_at ? p.closed_at.slice(0, 10) : undefined,
    streak: p.streak ?? null,
  }
}
