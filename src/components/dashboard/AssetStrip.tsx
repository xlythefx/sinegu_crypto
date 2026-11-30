import { displaySymbol, seriesColor } from '../../lib/chart'
import { fmtSigned } from '../../lib/format'
import type { GroupSeries } from '../../types/dashboard'
import PnlBreakdown from '../ui/PnlBreakdown'
import { useFeeBasis } from '../../context/FeeBasisContext'
import { onBasis } from '../../lib/feeBasis'

interface AssetStripProps {
  assets: GroupSeries[]
}

/** Bottom strip of compact per-asset cards: dot+symbol, signed total on the
 *  basis the "Profit shown" switch picks (hover for the other), Win%/PF/
 *  trades on that basis too, and a contribution bar. */
export default function AssetStrip({ assets }: AssetStripProps) {
  const { basis } = useFeeBasis()
  if (assets.length === 0) return null
  const shown = assets.map((a) => ({
    ...a,
    shownTotal: basis === 'net' ? a.total_net : a.total,
    shownWinRate: onBasis(basis, a.win_rate, a.win_rate_net),
    shownProfitFactor: onBasis(basis, a.profit_factor, a.profit_factor_net),
  }))
  const maxAbs = Math.max(1, ...shown.map((a) => Math.abs(a.shownTotal)))

  return (
    <div className="flex gap-3.5 flex-wrap" data-aos="fade-up" data-aos-delay="400">
      {shown.map((a, i) => {
        const negative = a.shownTotal < 0
        return (
          <div
            className="border border-border bg-surface grow basis-[200px] min-w-0 rounded-strip py-3.5 px-[15px]"
            key={a.id}
          >
            <div className="flex items-center justify-between mb-[9px]">
              <div className="flex items-center gap-[7px] text-[13px] font-extrabold min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">
                <span
                  className="w-[9px] h-[9px] rounded-[3px] flex-none"
                  style={{ background: seriesColor(a.id, i) }}
                />
                {displaySymbol(a.id)}
              </div>
              <PnlBreakdown gross={a.total} net={a.total_net} heading={displaySymbol(a.id)}>
                <span
                  className={`font-mono text-[13px] font-extrabold ${negative ? 'text-red' : 'text-green'}`}
                >
                  {fmtSigned(a.shownTotal)}
                </span>
              </PnlBreakdown>
            </div>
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
            <div className="mt-[9px] h-[5px] bg-surface2 rounded-[3px] overflow-hidden">
              <div
                className={`h-full rounded-[3px] ${negative ? 'bg-red' : 'bg-green'}`}
                style={{ width: `${Math.round((Math.abs(a.shownTotal) / maxAbs) * 100)}%` }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}
