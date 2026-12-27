import { Filter, Layers, X } from 'lucide-react'
import { coinColorMap, coinKey, displaySymbol } from '../../lib/chart'
import { fmtSigned } from '../../lib/format'
import type { GroupSeries } from '../../types/dashboard'
import PnlBreakdown from '../ui/PnlBreakdown'
import { useFeeBasis } from '../../context/FeeBasisContext'
import { onBasis } from '../../lib/feeBasis'
import { coinVerdict, type CoinTradingStatus } from '../../lib/coinTrading'
import NotTradingTag from '../ui/NotTradingTag'

interface AssetStripProps {
  assets: GroupSeries[]
  /** Coins the page is narrowed to (`?coins=`); empty = every coin. */
  picked?: string[]
  /** Click on a card: show only that coin, or take it back out. */
  onPick?: (key: string) => void
  /** The page's colour per coin (by coinKey), shared with the chart and the
   *  filter panel so a coin is one colour everywhere. */
  colors?: Record<string, string>
  /** The trader's own "is this coin trading" (GET /assets/trading-status);
   *  a coin that takes no new trade gets a red "Not trading" tag. Absent =
   *  not loaded (or it failed): no tag, never a guess. */
  trading?: CoinTradingStatus | null
}

/** Bottom strip of compact per-asset cards: dot+symbol, the strategy of the
 *  coin's latest trade (2026-12-27, from the API), signed total on the
 *  basis the "Profit shown" switch picks (hover for the other), Win%/PF/
 *  trades on that basis too, and a contribution bar.
 *
 *  With `onPick`, each card is a button feeding the dashboard's coin filter
 *  (2026-12-15): a click on a coin narrows the whole page to it, a click on a
 *  picked coin takes it back out — the same toggle as the floating panel. */
export default function AssetStrip({ assets, picked = [], onPick, colors, trading }: AssetStripProps) {
  const { basis } = useFeeBasis()
  if (assets.length === 0) return null
  // The page's colour per coin when it gives one (so a coin matches the
  // chart and the filter panel); else this card's own, still one per coin.
  const colorOf = colors ?? coinColorMap(assets.map((a) => a.id))
  const withStatus = assets.map((a) => {
    const verdict = trading ? coinVerdict(trading, a.id) : null
    return {
      ...a,
      key: coinKey(a.id),
      verdict,
      // Only a KNOWN "no" grays a card: no status loaded = no guess.
      off: verdict !== null && !verdict.trading,
      shownTotal: basis === 'net' ? a.total_net : a.total,
      shownWinRate: onBasis(basis, a.win_rate, a.win_rate_net),
      shownProfitFactor: onBasis(basis, a.profit_factor, a.profit_factor_net),
    }
  })
  // Coins the bot still trades lead, then the rest; inside each group the
  // most profitable first, on the basis the switch shows (the user, 2026-12-23).
  const byProfit = (x: { shownTotal: number }, y: { shownTotal: number }) => y.shownTotal - x.shownTotal
  const shown = [
    ...withStatus.filter((a) => !a.off).sort(byProfit),
    ...withStatus.filter((a) => a.off).sort(byProfit),
  ]
  const maxAbs = Math.max(1, ...shown.map((a) => Math.abs(a.shownTotal)))
  const narrowed = picked.length > 0

  return (
    <div data-aos="fade-up" data-aos-delay="400">
      {onPick && (
        <div className="mb-2 flex items-center gap-1.5 font-mono text-[10.5px] tracking-[0.4px] text-faint">
          <Filter size={11} />
          {narrowed
            ? 'CLICK A COIN TO TAKE IT OUT'
            : 'CLICK A COIN TO SHOW ONLY IT'}
        </div>
      )}
      <div className="flex gap-3.5 flex-wrap">
        {shown.map((a) => {
          const negative = a.shownTotal < 0
          const isPicked = picked.includes(a.key)
          const color = colorOf[a.key] ?? 'var(--accent)'
          const body = (
            <>
              <div className="flex items-center justify-between mb-[9px] gap-2">
                <div className="flex items-center gap-[7px] text-[13px] font-extrabold min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">
                  <span
                    className="w-[9px] h-[9px] rounded-[3px] flex-none"
                    style={{ background: color }}
                  />
                  {displaySymbol(a.id)}
                  {isPicked && (
                    <span className="inline-flex items-center gap-0.5 rounded-pill border border-accent-line bg-accent-soft px-1.5 py-px font-mono text-[9.5px] font-bold tracking-[0.3px] text-accent">
                      SHOWN <X size={9} />
                    </span>
                  )}
                </div>
                <PnlBreakdown
                  gross={a.total}
                  net={a.total_net}
                  heading={displaySymbol(a.id)}
                  hoverOnly={Boolean(onPick)}
                >
                  <span
                    className={`font-mono text-[13px] font-extrabold ${negative ? 'text-red' : 'text-green'}`}
                  >
                    {fmtSigned(a.shownTotal)}
                  </span>
                </PnlBreakdown>
              </div>
              {a.strategy && (
                <div
                  className="mb-2 flex min-w-0 items-center gap-1.5 text-[11.5px] font-semibold text-muted"
                  title={`Strategy of the latest ${displaySymbol(a.id)} trade: ${a.strategy}`}
                >
                  <Layers size={12} className="flex-none text-accent" aria-hidden="true" />
                  <span className="sr-only">Strategy: </span>
                  <span className="min-w-0 truncate">{a.strategy}</span>
                </div>
              )}
              {a.verdict && (
                <NotTradingTag customer verdict={a.verdict} className="mb-2 self-start" />
              )}
              <div className="flex gap-3.5 text-[10.5px] text-muted">
                <span>
                  Win{' '}
                  <strong className="text-text">
                    {a.shownWinRate !== null ? `${a.shownWinRate.toFixed(1)}%` : '—'}
                  </strong>
                </span>
                <span>
                  PF{' '}
                  <strong className="text-text">
                    {a.shownProfitFactor !== null ? a.shownProfitFactor.toFixed(2) : '—'}
                  </strong>
                </span>
                <span>
                  {a.trades} trade{a.trades === 1 ? '' : 's'}
                </span>
              </div>
              {/* Pushes the bar to the bottom, so a card with a "Not trading"
                  tag and one without still line up in a row. */}
              <div className="flex-1" aria-hidden="true" />
              <div className="mt-[9px] h-[5px] bg-surface2 rounded-[3px] overflow-hidden">
                <div
                  className={`h-full rounded-[3px] ${negative ? 'bg-red' : 'bg-green'}`}
                  style={{ width: `${Math.round((Math.abs(a.shownTotal) / maxAbs) * 100)}%` }}
                />
              </div>
            </>
          )

          // A coin the bot no longer trades is grayed out; hovering it brings
          // the colour back so its figures stay readable.
          const frame = `flex flex-col border bg-surface grow basis-[200px] min-w-0 rounded-strip py-3.5 px-[15px] text-left ${
            a.off ? 'opacity-55 grayscale hover:opacity-100 hover:grayscale-0 focus-visible:opacity-100 focus-visible:grayscale-0' : ''
          }`

          return onPick ? (
            <button
              type="button"
              key={a.id}
              onClick={() => onPick(a.key)}
              aria-pressed={isPicked}
              aria-label={
                isPicked
                  ? `${displaySymbol(a.id)}: take it out of the filter`
                  : `${displaySymbol(a.id)}: show only this coin`
              }
              className={`${frame} cursor-pointer transition-[border-color,box-shadow,transform,opacity,filter] duration-150 hover:-translate-y-px ${
                isPicked ? 'border-accent-line' : 'border-border hover:border-muted'
              }`}
              style={isPicked ? { boxShadow: `0 0 0 1.5px ${color}66` } : undefined}
            >
              {body}
            </button>
          ) : (
            <div className={`${frame} border-border`} key={a.id}>
              {body}
            </div>
          )
        })}
      </div>
    </div>
  )
}
