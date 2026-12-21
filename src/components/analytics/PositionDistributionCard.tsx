import { Target } from 'lucide-react'
import { coinKey, displaySymbol, distinctSeriesColors } from '../../lib/chart'
import { mergeByCoin } from '../../lib/analyticsFigures'
import { fmtSignedMoney } from '../../lib/format'
import type { SymbolStat } from '../../types/analytics'
import CardHeader from './CardHeader'
import PnlBreakdown from '../ui/PnlBreakdown'
import NotTradingTag from '../ui/NotTradingTag'
import { coinVerdict, type CoinTradingStatus } from '../../lib/coinTrading'

const R = 80
const CIRCUMFERENCE = 2 * Math.PI * R

interface PositionDistributionCardProps {
  bySymbol: SymbolStat[]
  /** Each coin's P&L after exchange fees (the "Profit shown" switch's default). */
  afterFees?: boolean
  /** Marks coins that take no new trade for this person (the admin's read of one user). */
  coinStatus?: CoinTradingStatus | null
}

/** "Position Distribution by Asset" — donut of trades per coin + legend.
 *  One row per coin (Binance's LTCUSDT and MEXC's LTC_USDT are one coin,
 *  `mergeByCoin`) and one colour each (`distinctSeriesColors`): until
 *  2026-12-09 the two spellings were two "LTC/USDT" rows sharing a React key,
 *  and a seventh coin reused the first one's colour. */
export default function PositionDistributionCard({
  bySymbol,
  afterFees = false,
  coinStatus = null,
}: PositionDistributionCardProps) {
  const coins = mergeByCoin(bySymbol)
  const colors = distinctSeriesColors(coins.map((s) => s.symbol))
  const totalTrades = coins.reduce((sum, s) => sum + s.trades, 0)
  const segments = coins.map((s, i) => ({
    key: coinKey(s.symbol),
    name: displaySymbol(s.symbol),
    color: colors[i],
    trades: s.trades,
    pct: totalTrades > 0 ? (s.trades / totalTrades) * 100 : 0,
    pnl: s.realized_pnl,
    pnlNet: s.realized_pnl_net,
    verdict: coinVerdict(coinStatus, s.symbol),
  }))

  let offset = 0

  return (
    <section
      className="rounded-card p-card border border-border bg-surface"
      data-aos="fade-up"
      data-aos-delay="300"
    >
      <CardHeader
        icon={Target}
        title="Position Distribution by Asset"
        subtitle={`Share of trades per coin · P&L ${afterFees ? 'after' : 'before'} fees`}
      />

      <div className="flex items-center gap-4 flex-wrap">
        <div className="relative w-[132px] flex-none mx-auto">
          <svg viewBox="0 0 220 220" className="w-full block">
            <g transform="rotate(-90 110 110)">
              {totalTrades === 0 && (
                <circle
                  cx="110"
                  cy="110"
                  r={R}
                  fill="none"
                  stroke="var(--hair)"
                  strokeWidth="32"
                />
              )}
              {segments.map((s) => {
                const len = (s.pct / 100) * CIRCUMFERENCE
                const dashOffset = -offset
                offset += len
                return (
                  <circle
                    key={s.key}
                    cx="110"
                    cy="110"
                    r={R}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="32"
                    strokeDasharray={`${Math.max(0, len - 2.5)} ${CIRCUMFERENCE - Math.max(0, len - 2.5)}`}
                    strokeDashoffset={dashOffset}
                  />
                )
              })}
            </g>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="font-mono text-[18px] font-extrabold tracking-[-0.3px]">
              {totalTrades}
            </span>
            <span className="text-[10.5px] font-bold tracking-[0.6px] text-faint uppercase">
              trades
            </span>
          </div>
        </div>

        <div className="flex-1 min-w-[200px] flex flex-col gap-1.5">
          {segments.length === 0 && (
            <div className="text-[12.5px] text-muted font-semibold">
              No closed trades yet
            </div>
          )}
          {segments.map((s) => (
            <div
              className="flex items-center gap-2.5 py-2 px-[11px] rounded-nav bg-surface2 border border-hair"
              key={s.key}
            >
              <span
                className="w-2.5 h-2.5 rounded-[3px] flex-none"
                style={{ background: s.color }}
              />
              <div className="flex flex-col min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-[12.5px] font-extrabold">{s.name}</span>
                  <NotTradingTag verdict={s.verdict} compact />
                </span>
                <span className="text-[11.5px] text-muted font-semibold">
                  {s.trades} trades · {s.pct.toFixed(1)}%
                </span>
              </div>
              <PnlBreakdown gross={s.pnl} net={s.pnlNet} heading={s.name} className="flex-none">
                <span
                  className={`font-mono text-[12.5px] font-bold ${(afterFees ? s.pnlNet : s.pnl) < 0 ? 'text-red' : 'text-green'}`}
                >
                  {fmtSignedMoney(afterFees ? s.pnlNet : s.pnl)}
                </span>
              </PnlBreakdown>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
