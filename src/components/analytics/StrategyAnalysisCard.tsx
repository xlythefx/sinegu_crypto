import { useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, Layers } from 'lucide-react'
import { useApiData } from '../../hooks/useApiData'
import { getPastPositions } from '../../services/dashboard'
import { pastPositionsToStrategyTrades } from '../../lib/strategyDetail'
import {
  computeStrategyStats,
  groupTradesByStrategy,
  type StrategyStats,
} from '../../lib/strategyStats'
import { fmtSignedMoney } from '../../lib/format'
import { linePath } from '../../lib/chart'
import PnlBreakdown from '../ui/PnlBreakdown'
import { useFeeBasis } from '../../context/FeeBasisContext'
import type { ExchangeFilter } from '../../context/ExchangeFilterContext'
import { basisLabel } from '../../lib/feeBasis'
import { OPEN_SCOPE, tradeInScope, type TradeScope } from '../../lib/tradeScope'
import CardHeader from './CardHeader'

const NO_EXCLUDE = new Set<string>()

/** The strategy's total on the basis in view. */
const leadTotal = (s: StrategyStats, afterFees: boolean) => (afterFees ? s.totalPnl : s.totalPnlGross)

/** Small cumulative-P&L sparkline for a strategy's equity series. */
function Sparkline({ stats, afterFees }: { stats: StrategyStats; afterFees: boolean }) {
  const W = 132
  const H = 40
  const values = useMemo(
    () => [
      0,
      ...stats.equitySeries.map((p) => (afterFees ? p.cumulative : p.cumulativeGross)),
    ],
    [stats.equitySeries, afterFees],
  )
  if (values.length < 2)
    return (
      <div className="w-[132px] h-10 flex-none max-[560px]:hidden bg-[repeating-linear-gradient(90deg,var(--hair),var(--hair)_2px,transparent_2px,transparent_6px)] opacity-40 rounded-[4px]" />
    )
  const up = leadTotal(stats, afterFees) >= 0
  const stroke = up ? 'var(--green)' : 'var(--red)'
  const d = linePath(values, W, H, 4)
  return (
    <svg
      className="w-[132px] h-10 flex-none max-[560px]:hidden"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d={d}
        fill="none"
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  )
}

/**
 * "Strategy Analysis" section for the Performance Analytics page. Self-fetches
 * the user's closed trades, groups them by the strategy tag, and lists each
 * strategy's headline stats with a link to its in-depth detail page — on the
 * basis the "Profit shown" switch picks (after fees by default), win rate and
 * profit factor included.
 *
 * It follows the page's filters (`scope`: exchange, dates, ticker and
 * strategy chips — 2026-12-05). It used to list every trade ever whatever
 * the filters said: with November picked it still read "289 trades".
 */
export default function StrategyAnalysisCard({ scope = OPEN_SCOPE }: { scope?: TradeScope }) {
  // Asked per exchange: on "All" the API leaves a demo account out when real
  // money exists, so a demo venue's trades only come back when it is picked.
  const venue = (scope.exchange || 'all') as ExchangeFilter
  const { data, loading, error } = useApiData(() => getPastPositions(venue), [venue])
  const [filter, setFilter] = useState<string>('all')
  const location = useLocation()
  const detailQuery = useMemo(() => {
    const q = new URLSearchParams()
    if (scope.from) q.set('since', scope.from)
    if (scope.to) q.set('until', scope.to)
    const text = q.toString()
    return text ? `?${text}` : ''
  }, [scope.from, scope.to])
  const { basis, afterFees, label } = useFeeBasis()

  const strategies = useMemo(() => {
    const trades = pastPositionsToStrategyTrades(
      (data ?? []).filter((r) => tradeInScope(r, scope)),
    )
    const grouped = groupTradesByStrategy(trades)
    return Array.from(grouped.entries())
      .map(([key, list]) => computeStrategyStats(key, list, NO_EXCLUDE, basis))
      .sort((a, b) => leadTotal(b, afterFees) - leadTotal(a, afterFees))
  }, [data, basis, afterFees, scope])

  // A pill whose strategy has no trades in the new view falls back to All.
  const active = strategies.some((s) => s.key === filter) ? filter : 'all'
  const visible =
    active === 'all' ? strategies : strategies.filter((s) => s.key === active)

  return (
    <section
      className="rounded-card p-card border border-border bg-surface"
      data-aos="fade-up"
    >
      <CardHeader icon={Layers} title="Strategy Analysis" subtitle={`How each of your trading strategies is performing · ${label}`} />

      {loading && !data ? (
        <p className="text-[13px] text-muted pt-[18px] px-0.5 pb-1.5 leading-[1.6]">
          Loading strategies…
        </p>
      ) : error ? (
        <p className="text-[13px] text-muted pt-[18px] px-0.5 pb-1.5 leading-[1.6]">
          Couldn’t load strategy data.
        </p>
      ) : strategies.length === 0 ? (
        <p className="text-[13px] text-muted pt-[18px] px-0.5 pb-1.5 leading-[1.6]">
          {(data ?? []).length > 0
            ? 'No closed trades in this view. Widen the dates or clear a filter above.'
            : 'No strategy-tagged trades yet. Once your bots close positions, each strategy’s performance will appear here.'}
        </p>
      ) : (
        <>
          {strategies.length > 1 && (
            <div className="flex flex-wrap gap-[7px] mb-3.5">
              <button
                type="button"
                className={`text-[12px] font-bold py-1.5 px-3 rounded-pill cursor-pointer font-body border ${active === 'all' ? 'bg-accent border-accent text-on-accent' : 'border-border bg-surface2 text-muted hover:border-accent-line hover:text-text'}`}
                onClick={() => setFilter('all')}
              >
                All
              </button>
              {strategies.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  className={`text-[12px] font-bold py-1.5 px-3 rounded-pill cursor-pointer font-body border ${active === s.key ? 'bg-accent border-accent text-on-accent' : 'border-border bg-surface2 text-muted hover:border-accent-line hover:text-text'}`}
                  onClick={() => setFilter((f) => (f === s.key ? 'all' : s.key))}
                >
                  {s.key}
                </button>
              ))}
            </div>
          )}

          {/* Sized by the card, not the screen (2026-12-09): in the page's left
              column two tiles side by side squeezed the name to "VW…". */}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,400px),1fr))] gap-[10px]">
            {visible.map((s) => (
              <Link
                key={s.key}
                // The page's date range goes with the link, and where to come
                // back to: the card showed "12 trades" for November and the
                // detail page then opened on every trade ever.
                to={`/dashboard/strategies/${encodeURIComponent(s.key)}${detailQuery}`}
                state={{ back: `${location.pathname}${location.search}` }}
                className="flex items-center gap-stack py-[13px] px-[15px] border border-hair rounded-strip bg-surface2 no-underline text-inherit transition-[border-color,transform] duration-150 hover:border-accent-line hover:-translate-y-px max-[560px]:gap-2.5"
              >
                <div className="flex flex-col gap-[3px] min-w-0 flex-1">
                  <div className="text-[14.5px] font-extrabold text-text whitespace-nowrap overflow-hidden text-ellipsis">
                    {s.key}
                  </div>
                  <div className="font-mono text-[11.5px] text-muted font-semibold">
                    {s.totalTrades} trades · {s.winrate.toFixed(1)}% WR · PF{' '}
                    {s.profitFactor === null ? '∞' : s.profitFactor.toFixed(2)}
                  </div>
                </div>
                <Sparkline stats={s} afterFees={afterFees} />
                <div className="flex flex-col items-end gap-1 flex-none">
                  {/* The row is a link, so the hover is mouse-only; the
                      other-basis line beneath is what a phone reads. */}
                  <PnlBreakdown hoverOnly gross={s.totalPnlGross} net={s.totalPnl} heading={s.key}>
                    <span
                      className={`font-mono text-[15px] font-extrabold ${leadTotal(s, afterFees) < 0 ? 'text-red' : 'text-green'}`}
                    >
                      {fmtSignedMoney(leadTotal(s, afterFees))}
                    </span>
                  </PnlBreakdown>
                  {s.fees !== 0 && (
                    <span className="font-mono text-[10.5px] text-faint whitespace-nowrap">
                      {fmtSignedMoney(leadTotal(s, !afterFees))} {basisLabel(afterFees ? 'gross' : 'net')}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-accent">
                    Details <ArrowRight size={13} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
