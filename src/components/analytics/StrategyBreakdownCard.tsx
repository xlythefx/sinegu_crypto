import { useMemo, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, Filter, Layers, X } from 'lucide-react'
import CardHeader from './CardHeader'
import PnlBreakdown from '../ui/PnlBreakdown'
import { linePath } from '../../lib/chart'
import { fmtNum, fmtMediumDate, fmtSignedMoney, fmtSignedPct } from '../../lib/format'
import type { StrategyStat } from '../../types/analytics'

interface StrategyBreakdownCardProps {
  rows: StrategyStat[]
  afterFees: boolean
  /** The strategy the whole page is narrowed to by this card, if one. */
  picked: string | null
  /** Narrow the whole page to one strategy; the same key again clears it. */
  onPick: (key: string) => void
  /** Where a strategy's own page is, with this view's filters (admin only). */
  strategyHref?: (key: string) => string
  /** The page's own words for whose trades these are. */
  subject?: string
}

const pct = (v: number | null) => (v === null ? '—' : fmtSignedPct(v, 2))
const tone = (v: number | null) => (v === null || v === 0 ? 'text-text' : v < 0 ? 'text-red' : 'text-green')

/** The strategy's days' % added, as a small curve (the Total Return curve). */
function Sparkline({ row, afterFees }: { row: StrategyStat; afterFees: boolean }) {
  const W = 120
  const H = 36
  const values = useMemo(() => {
    let sum = 0
    return [0, ...row.days.map((d) => (sum += (afterFees ? d.pct : d.pct_gross) ?? 0))]
  }, [row.days, afterFees])
  if (values.length < 3) return null
  const last = values[values.length - 1]
  return (
    <svg
      className="h-9 w-[120px] flex-none max-[560px]:hidden"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d={linePath(values, W, H, 4)}
        fill="none"
        stroke={last < 0 ? 'var(--red)' : 'var(--green)'}
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  )
}

function Figure({ label, value, className = '' }: { label: string; value: ReactNode; className?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-faint">{label}</span>
      <span className={`font-mono text-[14px] font-extrabold ${className}`}>{value}</span>
    </div>
  )
}

/**
 * Each strategy on one person's account (2026-12-22, the admin's
 * "Strategies" sub-page): its return, profit, win rate, profit factor,
 * drawdown and fees, on the basis the "Profit shown" switch picks.
 *
 * Every figure is the API's (`by_strategy`), computed the way the page
 * computes everything: the return is the strategy's share of each day added,
 * so picking a row (which narrows the whole page to it) shows the same
 * figure on every card above, and the rows' returns add up to the page's.
 */
export default function StrategyBreakdownCard({
  rows,
  afterFees,
  picked,
  onPick,
  strategyHref,
  subject = 'this account',
}: StrategyBreakdownCardProps) {
  const location = useLocation()
  const basis = afterFees ? 'after fees' : 'before fees'

  return (
    <section className="rounded-card border border-border bg-surface p-card" data-aos="fade-up">
      <CardHeader
        icon={Layers}
        title="Performance by Strategy"
        subtitle={`Each strategy on ${subject} · ${basis}. Their returns add up to the Total Return above.`}
      />
      {rows.length === 0 ? (
        <p className="px-0.5 pb-1.5 pt-2 text-[13px] leading-[1.6] text-muted">
          No closed trades in this view. Widen the dates or clear a filter above.
        </p>
      ) : (
        <div className="flex flex-col gap-[10px]">
          {rows.map((r) => {
            const pnl = afterFees ? r.realized_pnl_net : r.realized_pnl
            const ret = afterFees ? r.return_pct_net : r.return_pct
            const dd = afterFees ? r.max_drawdown_pct_net : r.max_drawdown_pct
            const wr = afterFees ? r.win_rate_net : r.win_rate
            const pf = afterFees ? r.profit_factor_net : r.profit_factor
            const isPicked = picked === r.strategy
            return (
              <div
                key={r.strategy}
                className={`flex flex-col gap-3 rounded-strip border bg-surface2 px-[15px] py-[13px] ${
                  isPicked ? 'border-accent-line' : 'border-hair'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-[3px]">
                    <span className="overflow-hidden text-ellipsis whitespace-nowrap text-[14.5px] font-extrabold text-text">
                      {r.strategy}
                    </span>
                    <span className="font-mono text-[11.5px] font-semibold text-muted">
                      {r.trades.toLocaleString('en-US')} {r.trades === 1 ? 'trade' : 'trades'}
                      {r.first_close && ` · ${fmtMediumDate(r.first_close)} – ${fmtMediumDate(r.last_close)}`}
                    </span>
                  </div>
                  <Sparkline row={r} afterFees={afterFees} />
                </div>

                <div className="grid grid-cols-6 gap-x-4 gap-y-3 max-[1100px]:grid-cols-3 max-[560px]:grid-cols-2">
                  <Figure label="Return" value={pct(ret)} className={tone(ret)} />
                  <Figure
                    label="Profit"
                    className={tone(pnl)}
                    value={
                      <PnlBreakdown gross={r.realized_pnl} net={r.realized_pnl_net} heading={r.strategy}>
                        {fmtSignedMoney(pnl)}
                      </PnlBreakdown>
                    }
                  />
                  <Figure label="Win rate" value={wr === null ? '—' : `${fmtNum(wr, 1)}%`} className="text-text" />
                  <Figure label="Profit factor" value={pf === null ? '∞' : fmtNum(pf, 2)} className="text-text" />
                  <Figure label="Max drawdown" value={dd === null ? '—' : `${fmtNum(dd, 2)} pts`} className="text-text" />
                  <Figure label="Exchange fees" value={fmtSignedMoney(-r.fees)} className="text-muted" />
                </div>

                {r.unmeasured_days > 0 && (
                  <p className="text-[11.5px] leading-[1.5] text-faint">
                    {r.unmeasured_days} {r.unmeasured_days === 1 ? 'day has' : 'days have'} no balance on record, so
                    {r.unmeasured_days === 1 ? ' it is' : ' they are'} left out of the return.
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onPick(r.strategy)}
                    aria-pressed={isPicked}
                    className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-pill border px-3 py-1.5 font-body text-[12px] font-bold ${
                      isPicked
                        ? 'border-accent bg-accent text-on-accent'
                        : 'border-border bg-surface text-muted hover:border-accent-line hover:text-text'
                    }`}
                  >
                    {isPicked ? <X size={13} aria-hidden="true" /> : <Filter size={13} aria-hidden="true" />}
                    {isPicked ? 'Showing only this · clear' : 'Show only this strategy'}
                  </button>
                  {strategyHref && (
                    <Link
                      to={strategyHref(r.strategy)}
                      state={{ back: `${location.pathname}${location.search}`, backLabel: 'Back to the profile' }}
                      className="inline-flex min-h-9 items-center gap-1 px-1.5 text-[12px] font-bold text-accent no-underline hover:underline"
                    >
                      Strategy page <ArrowRight size={13} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
