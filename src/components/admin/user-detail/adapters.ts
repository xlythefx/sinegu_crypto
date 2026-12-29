/** Adapters: admin position/trade rows → the shapes the reusable
 *  `src/components/positions/` tables render. No React here. */

import { displaySymbol } from '../../../lib/chart'
import { fmtDateTimeUtc } from '../../../lib/format'
import { closedTradeSide, openPositionSide } from '../../../lib/tradeSide'
import { strategyKey } from '../../../lib/tradeScope'
import type { AdminOpenPosition, AdminPastTrade } from '../../../types/admin'
import type { ActivePosition, ClosedTrade, Exchange } from '../../positions/types'

/** Map a broker string ('binance', 'Binance', …) to the display exchange. */
export function brokerToExchange(broker: string): Exchange {
  const b = broker.toLowerCase()
  if (b.includes('bybit')) return 'Bybit'
  if (b.includes('mexc')) return 'MEXC'
  return 'Binance'
}

/** Admin open position → Active Positions table row. */
export function toActiveRow(p: AdminOpenPosition): ActivePosition {
  const notional = Math.abs(p.position_amt * p.price)
  return {
    ticker: displaySymbol(p.symbol),
    side: openPositionSide(p.position_side, p.position_amt),
    qty: p.position_amt,
    // The ENTRY (the exchange's average over what is open); `price` is the mark.
    entryPrice: p.entry_price ?? null,
    markPrice: p.price,
    exchange: brokerToExchange(p.broker),
    unrealizedPnl: p.unrealized_pnl,
    pnlPct: notional > 0 ? (p.unrealized_pnl / notional) * 100 : 0,
    // The entry tag's strategy; undefined on an API that does not send it.
    strategy: p.strategy,
  }
}

/** Admin past trade → Closed Positions table row. */
export function toClosedRow(t: AdminPastTrade): ClosedTrade {
  return {
    ticker: displaySymbol(t.symbol),
    side: closedTradeSide(t.position_side, t.side),
    qty: t.position_amt,
    entryPrice: t.entry_price ?? null,
    exitPrice: t.price,
    // "Untagged", the name the strategy filter and Analytics give it.
    strategy: strategyKey(t.strategy),
    exchange: brokerToExchange(t.broker),
    pnl: t.realized_pnl,
    pending: t.result_pending === true,
    // What the trade added to its day's % (the API's; null = no balance on record).
    pnlPct: t.pct ?? null,
    pnlPctGross: t.pct_gross ?? null,
    fee: t.exchange_fee,
    feeSource: t.fee_source,
    positions: 1,
    // In UTC, labelled: the date filters cut UTC days, so a local time
    // would put a late trade on the next day beside an Oct 1–31 filter.
    closedAt: fmtDateTimeUtc(t.closed_at),
    closeSource: t.close_source ?? null,
    streak: t.streak ?? null,
  }
}
