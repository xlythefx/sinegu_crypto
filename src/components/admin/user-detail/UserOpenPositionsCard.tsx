import type { ReactNode } from 'react'
import { ArrowRight, CircleDot } from 'lucide-react'
import CardHeader from '../../analytics/CardHeader'
import NotTradingTag from '../../ui/NotTradingTag'
import EntryExitCell from '../../positions/EntryExitCell'
import { EXCHANGE_META } from '../../exchanges/meta'
import { displaySymbol } from '../../../lib/chart'
import { coinVerdict, type CoinTradingStatus } from '../../../lib/coinTrading'
import { fmtQty, fmtSignedMoney, fmtSignedPct } from '../../../lib/format'
import type { ScoreboardOpenPosition } from '../../../types/admin'

interface UserOpenPositionsCardProps {
  positions: ScoreboardOpenPosition[]
  /** Total open profit, as the strip above prints it. */
  unrealized: number
  trading: CoinTradingStatus
  /** More than one exchange in view: say which one each row is on. */
  showExchange: boolean
  onSeeTrades: () => void
}

const GRID =
  'grid grid-cols-2 gap-x-3 gap-y-2.5 min-[700px]:grid-cols-[minmax(0,1.3fr)_minmax(0,1.5fr)_minmax(130px,1fr)_minmax(110px,0.9fr)] min-[700px]:items-center'
const HEAD = 'font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-faint'

function Cell({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={`flex min-w-0 flex-col gap-0.5 ${className}`}>
      <span className={`${HEAD} min-[700px]:hidden`}>{label}</span>
      {children}
    </div>
  )
}

/**
 * What this person holds right now, and which strategy opened each position
 * (2026-12-28). Until then an open position named no strategy anywhere, so
 * the first trade of a new coin could not be told from an old one. The
 * strategy is the position's own entry tag; "No strategy on record" is a
 * position opened before tags existed or outside the bot. Full admins only:
 * a read-only collaborator's payload carries no positions.
 */
export default function UserOpenPositionsCard({
  positions,
  unrealized,
  trading,
  showExchange,
  onSeeTrades,
}: UserOpenPositionsCardProps) {
  return (
    <section className="mb-stack rounded-card border border-border bg-surface p-card">
      <CardHeader
        icon={CircleDot}
        title={`Open positions (${positions.length})`}
        subtitle={`Held right now · ${fmtSignedMoney(unrealized)} open profit. The dates above do not narrow these.`}
        actions={
          <button
            type="button"
            className="inline-flex min-h-11 cursor-pointer items-center gap-1 px-1 text-[12.5px] font-bold text-accent transition-colors duration-150 hover:underline"
            onClick={onSeeTrades}
          >
            All trades <ArrowRight size={13} aria-hidden="true" />
          </button>
        }
      />

      <div className={`${GRID} hidden border-b border-hair px-3 pb-2.5 min-[700px]:grid`}>
        <span className={HEAD}>Coin</span>
        <span className={HEAD}>Strategy</span>
        <span className={HEAD}>Entry / now</span>
        <span className={HEAD}>Open profit</span>
      </div>

      {positions.map((p) => {
        const value = Math.abs(p.position_amt * p.price)
        const share = value > 0 ? (p.unrealized_pnl / value) * 100 : null
        const tone = p.unrealized_pnl === 0 ? 'text-text' : p.unrealized_pnl < 0 ? 'text-red' : 'text-green'
        const venue = EXCHANGE_META[p.exchange]?.label ?? p.exchange
        return (
          <div key={`${p.exchange}-${p.id}`} className={`${GRID} border-b border-hair px-3 py-3 last:border-b-0`}>
            <div className="col-span-2 flex min-w-0 flex-col gap-0.5 min-[700px]:col-span-1">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-[13.5px] font-bold">{displaySymbol(p.symbol)}</span>
                <NotTradingTag verdict={coinVerdict(trading, p.symbol)} compact />
              </span>
              <span className="flex items-center gap-1.5 font-mono text-[11.5px] font-semibold">
                <span className={p.side === 'LONG' ? 'text-green' : 'text-red'}>{p.side}</span>
                <span className="font-normal text-faint">{fmtQty(Math.abs(p.position_amt))}</span>
                {showExchange && <span className="font-normal text-faint">· {venue}</span>}
              </span>
            </div>
            <Cell label="Strategy" className="col-span-2 min-[700px]:col-span-1">
              {p.strategy ? (
                <span className="text-[13.5px] font-semibold [overflow-wrap:anywhere]">{p.strategy}</span>
              ) : (
                <span className="text-[12.5px] text-muted">No strategy on record</span>
              )}
            </Cell>
            <Cell label="Entry / now">
              <EntryExitCell entry={p.entry_price} exit={p.price} exitLabel="Now" align="start" />
            </Cell>
            <Cell label="Open profit">
              <span className={`font-mono text-[13.5px] font-bold tabular-nums ${tone}`}>
                {fmtSignedMoney(p.unrealized_pnl)}
              </span>
              {share !== null && (
                <span className={`font-mono text-[11.5px] font-semibold ${tone}`}>
                  {fmtSignedPct(share, 2)} <span className="font-sans font-medium text-faint">of its value</span>
                </span>
              )}
            </Cell>
          </div>
        )
      })}
    </section>
  )
}
