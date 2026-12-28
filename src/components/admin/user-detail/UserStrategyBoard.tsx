import { useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowDown, ArrowRight, ArrowUp, ChevronRight, Layers } from 'lucide-react'
import CardHeader from '../../analytics/CardHeader'
import NotTradingTag from '../../ui/NotTradingTag'
import PnlBreakdown from '../../ui/PnlBreakdown'
import { displaySymbol } from '../../../lib/chart'
import { coinLogo, coinOf } from '../../../lib/coinLogos'
import { coinVerdict } from '../../../lib/coinTrading'
import { fmtShortDate, fmtSignedMoney, fmtSignedPct } from '../../../lib/format'
import { UNTAGGED_STRATEGY } from '../../../lib/tradeScope'
import {
  analyticsStrategyHref,
  isNewStrategy,
  periodRange,
  periodWords,
  sortStrategies,
  startsOpen,
  strategyPageHref,
  type ScorePeriod,
  type ScoreSort,
  type SortDir,
} from '../../../lib/userScoreboard'
import type {
  AdminUserScoreboard,
  ScoreboardCoin,
  ScoreboardHeld,
  ScoreboardStrategy,
} from '../../../types/admin'

interface UserStrategyBoardProps {
  uniId: string
  board: AdminUserScoreboard | null
  period: ScorePeriod
  loading: boolean
  /** A newer period / exchange is on its way; the rows shown are the last ones. */
  updating: boolean
  /** Switch the page to "All time" (offered when the period holds nothing). */
  onShowAllTime: () => void
}

// One row = one grid: three figures a line on a phone, the columns of a table
// from 700px. Two spellings, because a read-only collaborator has no "Open".
const GRID_OPEN =
  'grid grid-cols-3 gap-x-3 gap-y-2.5 min-[700px]:grid-cols-[minmax(0,2.3fr)_52px_64px_minmax(88px,1fr)_minmax(76px,0.9fr)_60px_minmax(76px,0.8fr)_minmax(96px,1fr)] min-[700px]:items-center'
const GRID_PLAIN =
  'grid grid-cols-3 gap-x-3 gap-y-2.5 min-[700px]:grid-cols-[minmax(0,2.3fr)_52px_64px_minmax(88px,1fr)_minmax(76px,0.9fr)_60px_minmax(76px,0.8fr)] min-[700px]:items-center'

const HEAD = 'font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-faint'
const NUM = 'font-mono text-[13.5px] font-bold tabular-nums'
const PILL = 'inline-flex flex-none items-center whitespace-nowrap rounded-pill border px-2 py-[2px] text-[10.5px] font-bold'
const LINK =
  'inline-flex min-h-11 items-center gap-1 text-[12.5px] font-bold text-accent no-underline transition-colors duration-150 hover:underline'

const tone = (v: number | null) => (v === null || v === 0 ? 'text-text' : v < 0 ? 'text-red' : 'text-green')
const pct = (v: number | null) => (v === null ? '—' : fmtSignedPct(v, 2))

const SORTS: { value: ScoreSort; label: string }[] = [
  { value: 'last', label: 'Last trade' },
  { value: 'profit', label: 'Profit' },
  { value: 'return', label: 'Return' },
  { value: 'trades', label: 'Trades' },
]

/** A figure with its column's name above it on a phone (no header row there). */
function Cell({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={`flex min-w-0 flex-col gap-0.5 ${className}`}>
      <span className={`${HEAD} min-[700px]:hidden`}>{label}</span>
      {children}
    </div>
  )
}

function CoinDot({ symbol }: { symbol: string }) {
  const src = coinLogo(symbol, null)
  return src ? (
    <img src={src} alt="" loading="lazy" className="h-5 w-5 flex-none rounded-full bg-surface2 object-cover" />
  ) : (
    <span
      className="grid h-5 w-5 flex-none place-items-center rounded-full border border-accent-line bg-accent-soft font-mono text-[8.5px] font-bold text-accent"
      aria-hidden="true"
    >
      {coinOf(symbol).slice(0, 2)}
    </span>
  )
}

/** "1 long" / "2 · long + short", with the open profit under it. */
function Held({ held }: { held: ScoreboardHeld | null | undefined }) {
  if (!held || held.count === 0) return <span className="font-mono text-[13.5px] text-faint">—</span>
  const sides = held.sides.map((s) => s.toLowerCase()).join(' + ')
  return (
    <span className="flex flex-col gap-0.5">
      <span className="text-[12.5px] font-bold">
        {held.count} {held.count === 1 ? sides : `· ${sides}`}
      </span>
      <span className={`font-mono text-[11.5px] font-semibold ${tone(held.unrealized_pnl)}`}>
        {fmtSignedMoney(held.unrealized_pnl)}
      </span>
    </span>
  )
}

function Profit({ gross, net, trades }: { gross: number; net: number; trades: number }) {
  if (trades === 0) return <span className="font-mono text-[13.5px] text-faint">—</span>
  return (
    <span className={`${NUM} ${tone(net)}`}>
      {/* hoverOnly: the row itself is the tap target. */}
      <PnlBreakdown gross={gross} net={net} hoverOnly>
        {fmtSignedMoney(net)}
      </PnlBreakdown>
    </span>
  )
}

function CoinRow({
  coin,
  grid,
  showOpen,
  verdict,
}: {
  coin: ScoreboardCoin
  grid: string
  showOpen: boolean
  verdict: ReturnType<typeof coinVerdict>
}) {
  const name = (
    <div className="col-span-3 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 min-[700px]:col-span-1 min-[700px]:pl-7">
      <CoinDot symbol={coin.symbol} />
      <span className="text-[13.5px] font-semibold">{displaySymbol(coin.symbol)}</span>
      <NotTradingTag verdict={verdict} compact />
    </div>
  )
  // On a phone a coin keeps to one line of figures: win rate and last trade
  // stay on its strategy's line, and "Open now" shows only when it holds something.
  const open = showOpen && (
    <Cell label="Open now" className={coin.open ? '' : 'max-[699px]:hidden'}>
      <Held held={coin.open} />
    </Cell>
  )

  if (coin.trades === 0) {
    return (
      <div className={`${grid} border-t border-hair px-3 py-3`}>
        {name}
        <div className="hidden min-[700px]:block" />
        <div className="col-span-2 min-[700px]:col-span-5">
          <span className={`${PILL} border-accent-line bg-accent-soft text-accent`}>No closed trade yet</span>
        </div>
        {open}
      </div>
    )
  }

  return (
    <div className={`${grid} border-t border-hair px-3 py-3`}>
      {name}
      <div className="hidden min-[700px]:block" />
      <Cell label="Trades">
        <span className={NUM}>{coin.trades}</span>
      </Cell>
      <Cell label="Profit">
        <Profit gross={coin.realized_pnl} net={coin.realized_pnl_net} trades={coin.trades} />
      </Cell>
      <Cell label="Return">
        <span className={`${NUM} ${tone(coin.return_pct_net)}`}>{pct(coin.return_pct_net)}</span>
      </Cell>
      <Cell label="Win rate" className="max-[699px]:hidden">
        <span className={NUM}>{coin.win_rate_net === null ? '—' : `${coin.win_rate_net.toFixed(0)}%`}</span>
      </Cell>
      <Cell label="Last trade" className="max-[699px]:hidden">
        <span className="font-mono text-[12.5px] text-muted">{coin.last_close ? fmtShortDate(coin.last_close) : '—'}</span>
      </Cell>
      {open}
    </div>
  )
}

/**
 * Every strategy on this person's accounts, and under each the coins it
 * traded (2026-12-28, after Dima could not find how the Sub-master's new
 * strategies and coins were doing). One line per strategy: closed trades in
 * the period, profit after fees, return, win rate, last trade and what it
 * holds open now. A line opens to its coins; a coin that holds a position
 * but has not closed one yet is listed as "No closed trade yet", so a new
 * coin shows up the moment it trades.
 *
 * Every figure is the API's (`Admin\UserScoreboard`, the computation behind
 * Performance Analytics → Strategies), so a row equals that page for the same
 * dates, the coins add up to their strategy and the strategies to the Return
 * above (each day to 2 decimals). Nothing here divides.
 */
export default function UserStrategyBoard({ uniId, board, period, loading, updating, onShowAllTime }: UserStrategyBoardProps) {
  const location = useLocation()
  const [sort, setSort] = useState<{ by: ScoreSort; dir: SortDir }>({ by: 'last', dir: 'desc' })
  // Only the rows someone clicked; the rest follow `startsOpen`.
  const [toggled, setToggled] = useState<Record<string, boolean>>({})

  const words = periodWords(period)
  const showOpen = board?.open !== undefined
  const grid = showOpen ? GRID_OPEN : GRID_PLAIN
  const rows = board ? sortStrategies(board.strategies, sort.by, sort.dir) : []
  const range = periodRange(period)
  const view = { exchange: board?.exchange ?? 'all', from: range.from, to: range.to, period }
  const back = { back: `${location.pathname}${location.search}`, backLabel: 'Back to the profile' }

  const pickSort = (by: ScoreSort) =>
    setSort((s) => (s.by === by ? { by, dir: s.dir === 'desc' ? 'asc' : 'desc' } : { by, dir: 'desc' }))
  const isOpen = (row: ScoreboardStrategy) => toggled[row.strategy] ?? (rows.length === 1 || startsOpen(row))

  const sortHead = (by: ScoreSort, label: string) => {
    const on = sort.by === by
    const Arrow = sort.dir === 'desc' ? ArrowDown : ArrowUp
    return (
      <button
        type="button"
        className={`${HEAD} -my-2 inline-flex min-h-9 cursor-pointer items-center gap-1 transition-colors duration-150 hover:text-text ${on ? 'text-text' : ''}`}
        aria-label={`Sort by ${label.toLowerCase()}${on ? (sort.dir === 'desc' ? ', highest first' : ', lowest first') : ''}`}
        onClick={() => pickSort(by)}
      >
        {label}
        {on && <Arrow size={11} aria-hidden="true" />}
      </button>
    )
  }

  return (
    <section className="mb-stack rounded-card border border-border bg-surface p-card">
      <CardHeader
        icon={Layers}
        title="Strategies and coins"
        subtitle={`Closed trades after exchange fees · ${words}. Open a strategy to see its coins.`}
        actions={
          rows.length > 1 && (
            // A phone has no header row to sort from.
            <label className="flex items-center gap-2 text-[12.5px] text-muted min-[700px]:hidden">
              Sort
              <select
                className="h-11 cursor-pointer rounded-field border border-border bg-surface2 px-2.5 text-[12.5px] font-semibold text-text"
                value={sort.by}
                onChange={(e) => setSort({ by: e.target.value as ScoreSort, dir: 'desc' })}
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          )
        }
      />

      {!board ? (
        <div className="grid min-h-[160px] place-items-center text-[13.5px] text-muted">
          {loading ? 'Loading strategies…' : 'Could not load the strategies.'}
        </div>
      ) : rows.length === 0 ? (
        <div className="flex min-h-[140px] flex-col items-center justify-center gap-3 rounded-row border border-dashed border-border bg-surface2 px-4 py-6 text-center text-[13.5px] text-muted">
          <span>
            {board.accounts === 0
              ? 'No exchange account is connected, so there is nothing to list.'
              : period === 'all'
                ? 'No trade yet: nothing has closed and nothing is open.'
                : `No trade closed ${period === 'month' ? 'this month' : `in the ${words}`}, and nothing is open.`}
          </span>
          {board.accounts > 0 && period !== 'all' && (
            <button
              type="button"
              className="inline-flex min-h-11 cursor-pointer items-center rounded-btn border border-accent-line bg-accent-soft px-3.5 text-[12.5px] font-semibold text-accent transition-colors duration-150 hover:bg-accent hover:text-on-accent"
              onClick={onShowAllTime}
            >
              Show all time
            </button>
          )}
        </div>
      ) : (
        <div
          className={`transition-opacity duration-200 ${updating ? 'opacity-60' : ''}`}
          aria-busy={updating || undefined}
        >
          {/* header row: a table from 700px */}
          <div className={`${grid} hidden border-b border-hair px-3 pb-2.5 min-[700px]:grid`}>
            <span className={HEAD}>Strategy</span>
            <span className={HEAD}>Coins</span>
            {sortHead('trades', 'Trades')}
            {sortHead('profit', 'Profit')}
            {sortHead('return', 'Return')}
            <span className={HEAD}>Win</span>
            {sortHead('last', 'Last trade')}
            {showOpen && <span className={HEAD}>Open now</span>}
          </div>

          <div key={`${sort.by}-${sort.dir}`} className="animate-[fadeup_0.35s_ease-out]">
            {rows.map((row) => {
              const open = isOpen(row)
              const panel = `strategy-coins-${row.strategy.replace(/[^a-z0-9]+/gi, '-')}`
              const named = row.strategy !== UNTAGGED_STRATEGY
              return (
                <div key={row.strategy} className="border-b border-hair last:border-b-0">
                  <div
                    className={`${grid} cursor-pointer px-3 py-3 transition-colors duration-150 hover:bg-surface2`}
                    onClick={() => setToggled((t) => ({ ...t, [row.strategy]: !open }))}
                  >
                    <div className="col-span-3 min-w-0 min-[700px]:col-span-1">
                      {/* The row is the tap target; the button is its keyboard and screen-reader handle. */}
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={panel}
                        className="flex min-h-11 w-full cursor-pointer items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        <ChevronRight
                          size={16}
                          aria-hidden="true"
                          className={`flex-none text-faint transition-transform duration-200 ${open ? 'rotate-90' : ''}`}
                        />
                        <span className="min-w-0 text-[13.5px] font-bold [overflow-wrap:anywhere]">{row.strategy}</span>
                        {isNewStrategy(row) && (
                          <span className={`${PILL} border-[color-mix(in_srgb,var(--green)_40%,transparent)] bg-[color-mix(in_srgb,var(--green)_12%,transparent)] text-green`}>
                            New
                          </span>
                        )}
                      </button>
                    </div>
                    <div className="hidden min-[700px]:block">
                      <span className={NUM}>{row.coins.length}</span>
                    </div>
                    <Cell label="Trades">
                      <span className={NUM}>{row.trades}</span>
                    </Cell>
                    <Cell label="Profit">
                      <Profit gross={row.realized_pnl} net={row.realized_pnl_net} trades={row.trades} />
                    </Cell>
                    <Cell label="Return">
                      <span className={`${NUM} ${tone(row.return_pct_net)}`}>{pct(row.return_pct_net)}</span>
                    </Cell>
                    <Cell label="Win rate">
                      <span className={NUM}>{row.win_rate_net === null ? '—' : `${row.win_rate_net.toFixed(0)}%`}</span>
                    </Cell>
                    <Cell label="Last trade">
                      <span className="font-mono text-[12.5px] text-muted">
                        {row.last_close ? fmtShortDate(row.last_close) : '—'}
                      </span>
                    </Cell>
                    {showOpen && (
                      <Cell label="Open now">
                        <Held
                          held={
                            row.open
                              ? {
                                  count: row.open,
                                  sides: [...new Set(row.coins.flatMap((c) => c.open?.sides ?? []))],
                                  unrealized_pnl: row.open_unrealized_pnl ?? 0,
                                }
                              : null
                          }
                        />
                      </Cell>
                    )}
                  </div>

                  {open && (
                    <div
                      id={panel}
                      className="animate-[fadeup_0.25s_ease-out] bg-[color-mix(in_srgb,var(--surface2)_55%,transparent)] max-[699px]:ml-3 max-[699px]:border-l-2 max-[699px]:border-accent-line"
                    >
                      {row.coins.map((coin) => (
                        <CoinRow
                          key={coin.coin}
                          coin={coin}
                          grid={grid}
                          showOpen={showOpen}
                          verdict={coinVerdict(board.trading, coin.symbol)}
                        />
                      ))}
                      <div className="flex flex-wrap items-center gap-x-4 border-t border-hair px-3 py-1 min-[700px]:gap-x-6 min-[700px]:pl-10">
                        {row.unmeasured_days > 0 && (
                          <span className="py-2 text-[12.5px] text-muted">
                            {row.unmeasured_days} {row.unmeasured_days === 1 ? 'day has' : 'days have'} no balance on record
                            and {row.unmeasured_days === 1 ? 'is' : 'are'} left out of the return.
                          </span>
                        )}
                        {row.trades > 0 && (
                          <Link to={analyticsStrategyHref(uniId, row.strategy, view)} className={LINK}>
                            Open in Analytics <ArrowRight size={13} aria-hidden="true" />
                          </Link>
                        )}
                        {named && (
                          <Link to={strategyPageHref(uniId, row.strategy, view)} state={back} className={LINK}>
                            Strategy page <ArrowRight size={13} aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {board.untraded_coins.length > 0 && (
            <div className="mt-3.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 border-t border-hair pt-3.5 text-[12.5px] text-muted">
              <span className="font-semibold text-text">Set up, no trade yet:</span>
              {board.untraded_coins.map((coin) => (
                <span key={coin} className="inline-flex items-center gap-1.5 rounded-pill border border-hair bg-surface2 py-[3px] pl-1 pr-2.5 font-semibold text-text">
                  <CoinDot symbol={coin} />
                  {coinOf(coin)}
                </span>
              ))}
              <span>These coins can open a trade on this account and have not traded on it.</span>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
