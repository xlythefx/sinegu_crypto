import EntryExitCell from './EntryExitCell'
import SideTag from './SideTag'
import type { ActivePosition } from './types'

const TH = 'text-left text-[11px] font-bold tracking-[0.04em] uppercase text-faint py-2.5 px-3 border-b border-hair whitespace-nowrap'
const TD = 'py-3 px-3 border-b border-hair align-middle'

function tickerInitials(ticker: string) {
  return ticker.split('/')[0].slice(0, 3)
}

/** Active positions table:
 *  Ticker (+ LONG/SHORT and size) · Entry / Now · Exchange · Unrealized P&L.
 *  There was an "Increments" column that printed 1 for every position, a 3/3
 *  stack included: the count was never sent (it needs the staff-only sizing),
 *  so the column is gone rather than wrong. */
export default function ActivePositionsTable({
  rows,
  showStrategy = false,
}: {
  rows: ActivePosition[]
  /** Admin's per-user list: a Strategy column from each position's entry tag. */
  showStrategy?: boolean
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr>
            <th className={TH}>Ticker</th>
            {showStrategy && <th className={TH}>Strategy</th>}
            <th className={TH}>Entry / Now</th>
            <th className={TH}>Exchange</th>
            <th className={TH}>Unrealized P&L</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={showStrategy ? 5 : 4} className="py-7 px-3">
                {/* The table is wider than a phone; centred in it, this
                    sentence was cut off ("…matching the s"). Pinned to the
                    visible edge and limited to the screen's width instead. */}
                <div className="sticky left-0 max-w-[calc(100vw-7.5rem)] text-center text-muted text-[13px] sm:max-w-none">
                  No positions found matching the selected filters.
                </div>
              </td>
            </tr>
          )}
          {rows.map((row) => {
            const positive = row.unrealizedPnl >= 0
            const tone = positive ? 'text-green' : 'text-red'
            return (
              <tr
                key={`${row.ticker}-${row.exchange}-${row.side ?? ''}-${row.strategy ?? ''}`}
                className="transition-colors hover:bg-surface2"
              >
                <td className={TD}>
                  <div className="flex items-center gap-[9px] whitespace-nowrap">
                    <span className="inline-flex items-center justify-center w-[30px] h-[30px] rounded-[9px] bg-accent-soft border border-accent-line text-accent text-[9.5px] font-semibold flex-none font-mono">
                      {tickerInitials(row.ticker)}
                    </span>
                    <span className="flex flex-col gap-px">
                      <span className="font-bold">{row.ticker}</span>
                      <SideTag side={row.side} qty={row.qty} />
                    </span>
                  </div>
                </td>
                {showStrategy && (
                  <td className={TD}>
                    {row.strategy ? (
                      <span className="text-[12.5px] font-semibold">{row.strategy}</span>
                    ) : (
                      <span className="text-[12.5px] text-muted">None on record</span>
                    )}
                  </td>
                )}
                <td className={TD}>
                  <EntryExitCell
                    entry={row.entryPrice}
                    exit={row.markPrice}
                    exitLabel="Now"
                    align="start"
                  />
                </td>
                <td className={TD}>
                  <span className="inline-flex items-center py-[3px] px-[9px] rounded-pill border border-border text-[11.5px] font-semibold text-muted whitespace-nowrap">
                    {row.exchange}
                  </span>
                </td>
                <td className={TD}>
                  <div className="flex flex-col gap-0.5">
                    <span className={`text-[13px] font-bold font-mono ${tone}`}>
                      {positive ? '+' : '−'}${Math.abs(row.unrealizedPnl).toFixed(2)}
                    </span>
                    <span
                      className={`text-[11px] font-semibold font-mono ${tone}`}
                      title="Unrealized P&L as a share of the position's value. Your exchange app shows the return on the margin used, which is larger at leverage."
                    >
                      {positive ? '+' : '−'}
                      {Math.abs(row.pnlPct).toFixed(2)}%
                      <span className="ml-1 font-sans font-medium text-faint">of value</span>
                    </span>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
