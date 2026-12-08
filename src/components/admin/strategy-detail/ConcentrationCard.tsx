import { useMemo } from 'react'
import { Target } from 'lucide-react'
import { fmtSignedMoney } from '../../../lib/format'
import type { StrategyDetailStats } from '../../../lib/strategyStats'

const CARD = 'flex flex-col rounded-card border border-border bg-surface p-card'
const TITLE_ROW = 'flex items-center gap-2.5 mb-3.5'
const CHIP =
  'w-7 h-7 rounded-[9px] bg-accent-soft border border-accent-line grid place-items-center text-accent flex-none'
const CARD_TITLE = 'font-display text-[15px] font-extrabold'
const CARD_SUB = 'text-[12px] text-muted mt-px'
const EMPTY =
  'py-[30px] px-4 border border-dashed border-border rounded-row bg-surface2 text-center text-[13px] text-muted'

/**
 * Which coins the result came from: one split bar across all coins (each in
 * its own colour), then a row per coin with its P&L after fees, its share,
 * and how many trades it took and won. Flags over-reliance on one ticker.
 *
 * It sits beside Rolling Performance, whose chart is tall: the card is a
 * column that fills the row, so a strategy on two coins does not leave a
 * blank half-card.
 */
export default function ConcentrationCard({
  stats,
}: {
  stats: StrategyDetailStats
}) {
  const top = stats.concentration[0] ?? null
  const highConcentration =
    stats.top3Share >= 80 && stats.concentration.length > 3

  const rows = useMemo(() => {
    const asset = new Map(stats.byAsset.map((a) => [a.ticker, a]))
    return stats.concentration.map((c) => ({ ...c, asset: asset.get(c.ticker) ?? null }))
  }, [stats.byAsset, stats.concentration])

  return (
    <section className={CARD} data-aos="fade-up" data-aos-delay="50">
      <div className={TITLE_ROW}>
        <span className={CHIP}>
          <Target size={16} />
        </span>
        <div>
          <div className={CARD_TITLE}>Concentration</div>
          <div className={CARD_SUB}>Which coins the result came from</div>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className={EMPTY}>No trades in this view.</div>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[12.5px]">
            {top && (
              <span>
                Top: <b>{top.display}</b>{' '}
                <em className={`not-italic ${top.pnl >= 0 ? 'text-green' : 'text-red'}`}>
                  ({fmtSignedMoney(top.pnl)})
                </em>
              </span>
            )}
            {rows.length > 1 && (
              <span className="text-muted">
                Top {Math.min(3, rows.length)} = {stats.top3Share.toFixed(0)}% of activity
              </span>
            )}
            {highConcentration && (
              <span className="py-0.5 px-[9px] border border-accent-line rounded-pill text-[11px] font-bold text-accent bg-accent-soft">
                High concentration
              </span>
            )}
          </div>

          {/* The split at a glance: one segment per coin, in the coin's colour. */}
          <div className="mb-4 flex h-3 w-full overflow-hidden rounded-pill bg-surface2" aria-hidden="true">
            {rows.map((r) => (
              <span
                key={r.ticker}
                className="block h-full border-r-2 border-surface last:border-r-0"
                style={{ width: `${r.pctAbs}%`, background: r.asset?.color ?? 'var(--muted)' }}
                title={`${r.display} · ${r.pctAbs.toFixed(0)}%`}
              />
            ))}
          </div>

          <div className="flex max-h-[260px] flex-1 flex-col gap-3 overflow-y-auto pr-0.5">
            {rows.map((r) => (
              <div key={r.ticker} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold whitespace-nowrap">
                      <i
                        className="h-[9px] w-[9px] flex-none rounded-full"
                        style={{ background: r.asset?.color ?? 'var(--muted)' }}
                      />
                      {r.display}
                    </span>
                    {r.asset && (
                      <span className="text-[11px] text-faint whitespace-nowrap">
                        {r.asset.trades} trade{r.asset.trades === 1 ? '' : 's'} · {r.asset.winrate.toFixed(0)}% won
                      </span>
                    )}
                  </span>
                  <span className="flex flex-none items-baseline gap-2.5">
                    <span
                      className={`font-mono text-[12.5px] font-bold ${r.pnl >= 0 ? 'text-green' : 'text-red'}`}
                    >
                      {fmtSignedMoney(r.pnl)}
                    </span>
                    <span className="w-9 text-right font-mono text-[11px] text-faint">
                      {r.pctAbs.toFixed(0)}%
                    </span>
                  </span>
                </div>
                <span className="h-2 overflow-hidden rounded-[4px] bg-surface2">
                  <span
                    className={`block h-full rounded-[4px] ${r.pnl >= 0 ? 'bg-green' : 'bg-red'}`}
                    style={{ width: `${Math.max(2, r.pctAbs)}%` }}
                  />
                </span>
              </div>
            ))}
          </div>

          <p className="mt-4 border-t border-hair pt-3 text-[11.5px] leading-relaxed text-muted">
            <b className="font-semibold text-text">%</b> = each coin&apos;s part of all the money the
            strategy moved, a loss counted like a win. Green = it made money after fees, red = it
            lost money.
          </p>
        </>
      )}
    </section>
  )
}
