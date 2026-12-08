import { useMemo } from 'react'
import { Pause, Play } from 'lucide-react'
import PnlBreakdown from '../../ui/PnlBreakdown'
import { fmtMediumDate, fmtMoney, fmtSignedMoney } from '../../../lib/format'
import {
  COVER_H,
  COVER_W,
  coverScene,
  dailyFromTrades,
  prettyStrategyName,
} from '../../../lib/strategyCover'
import type { StrategyDetailStats, StrategyTrade } from '../../../lib/strategyStats'

/** Glass tiles on the picture: fixed colours, like the cover itself. */
const TILE =
  'flex min-w-0 flex-col gap-1 rounded-[12px] border border-white/10 bg-[rgba(8,10,20,0.72)] px-3.5 py-2.5 backdrop-blur-[3px]'
const TILE_LABEL = 'font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-white/55'
const TILE_VALUE = 'font-display text-[20px] font-extrabold leading-none max-[560px]:text-[17px]'
const TILE_SUB = 'truncate text-[11px] text-white/60'

const GAIN = 'text-[#2fd67a]'
const LOSS = 'text-[#ff5a5a]'

/** "Oct 5" — a UTC day without its year, for the narrow tile. */
function shortDay(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

/** The day a trade closed, 'YYYY-MM-DD' — the first/last of the view. */
function span(stats: StrategyDetailStats): [string, string] {
  const days = stats.trades.map((t) => t.day).filter(Boolean).sort()
  return [days[0] ?? '', days[days.length - 1] ?? '']
}

/** The plain-English line under the name: what the shown trades did. */
function storyOf(stats: StrategyDetailStats | null): string {
  if (!stats || stats.totalTrades === 0) return 'No closed trades match the filters below.'
  const [first, last] = span(stats)
  const n = stats.totalTrades
  const when =
    first && last
      ? first === last
        ? `On ${fmtMediumDate(first)}`
        : `From ${fmtMediumDate(first)} to ${fmtMediumDate(last)}`
      : 'So far'
  const money = `${stats.totalPnl >= 0 ? 'made' : 'lost'} ${fmtMoney(Math.abs(stats.totalPnl))} after exchange fees`
  const tally = `${stats.wins} won and ${stats.losses} lost`
  const ratio =
    stats.losses === 0
      ? ' Not one losing trade.'
      : stats.profitFactor !== null && stats.profitFactor > 0
        ? ` For every $1 it lost, it made ${fmtMoney(stats.profitFactor)}.`
        : ''
  return `${when} it closed ${n.toLocaleString()} trade${n === 1 ? '' : 's'} and ${money}. ${tally}.${ratio}`
}

/**
 * The top of a strategy's page (2026-12-08, the user: "a cover at the top
 * that shows this"): a pixel-art night sky over one candle per trading day of
 * the strategy (lib/strategyCover), its name in words, whether it is taking
 * entries, a one-paragraph story of the trades on screen, and four plain
 * tiles. The art is drawn from EVERY trade of the strategy, so it stays the
 * same picture whatever the filters; the words and tiles follow the filters.
 */
export default function StrategyCover({
  strategyKey,
  allTrades,
  stats,
  enabled,
  scope,
}: {
  strategyKey: string
  /** Every closed trade of the strategy, unfiltered — the art. */
  allTrades: StrategyTrade[]
  /** The trades the filters keep; null when none match. */
  stats: StrategyDetailStats | null
  /** The Active / Paused switch on the Strategies page. */
  enabled: boolean
  /** "every coin · every exchange · every account · All time". */
  scope: string
}) {
  const scene = useMemo(
    () => coverScene(strategyKey, dailyFromTrades(allTrades)),
    [strategyKey, allTrades],
  )
  const name = prettyStrategyName(strategyKey)
  const [first, last] = stats ? span(stats) : ['', '']
  const pf = stats?.profitFactor ?? null

  return (
    <section
      className="relative mb-4 overflow-hidden rounded-card border border-accent-line bg-[linear-gradient(180deg,#090c1e_0%,#141036_55%,#1f1530_100%)] text-white max-[760px]:bg-[#0b0f24]"
      data-aos="fade-up"
      aria-label={`${name} — strategy cover`}
    >
      {/* Desktop: the picture fills the cover. Phone: a banner across the top
          with the words under it, so no candle or moon lands behind them. */}
      <svg
        className="absolute inset-0 h-full w-full max-[760px]:bottom-auto max-[760px]:h-[170px] max-[760px]:bg-[linear-gradient(180deg,#0b0f24_0%,#1a1440_100%)]"
        viewBox={`0 0 ${COVER_W} ${COVER_H}`}
        preserveAspectRatio="xMaxYMax slice"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {scene.rects.map((r, i) => (
          <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill={r.fill} opacity={r.opacity ?? 1} />
        ))}
      </svg>
      {/* Readability (2026-12-08, the user: "darken it, easier to read"): dark
          across the words and tiles (the left ~60%), the candles clear only on
          the right, plus a soft fade along the bottom behind the tiles. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,8,18,0)_0%,rgba(6,8,18,0)_50%,rgba(6,8,18,0.6)_100%),linear-gradient(90deg,rgba(6,8,18,0.96)_0%,rgba(6,8,18,0.9)_40%,rgba(6,8,18,0.72)_58%,rgba(6,8,18,0.38)_80%,rgba(6,8,18,0.2)_100%)] max-[760px]:bottom-auto max-[760px]:h-[170px] max-[760px]:bg-[linear-gradient(180deg,rgba(11,15,36,0.15)_0%,rgba(11,15,36,0.25)_60%,#0b0f24_100%)]"
      />

      <div className="relative flex flex-col gap-4 p-6 max-[760px]:pt-[158px] max-[560px]:p-4 max-[560px]:pt-[158px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="border-2 border-[#d9ad55] bg-[#d9ad55]/15 px-2 py-[3px] font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#f3d48c]">
            Strategy
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-[3px] text-[11.5px] font-bold ${
              enabled
                ? 'border-[#2fd67a]/40 bg-[#2fd67a]/15 text-[#2fd67a]'
                : 'border-[#ff5a5a]/40 bg-[#ff5a5a]/15 text-[#ff5a5a]'
            }`}
            title={
              enabled
                ? 'Its signals open new trades.'
                : 'Paused: its entry signals are refused; open trades can still close.'
            }
          >
            {enabled ? <Play size={11} aria-hidden="true" /> : <Pause size={11} aria-hidden="true" />}
            {enabled ? 'Active' : 'Paused'}
          </span>
        </div>

        <div className="max-w-[680px]">
          <h1 className="font-display text-[34px] font-extrabold leading-[1.05] tracking-[-0.6px] [overflow-wrap:anywhere] max-[560px]:text-[25px]">
            {name}
          </h1>
          {name !== strategyKey && (
            <p className="mt-1 font-mono text-[11px] text-white/45">Signal name: {strategyKey}</p>
          )}
          <p className="mt-2.5 text-[14px] leading-relaxed text-white/90 max-[560px]:text-[13px]">
            {storyOf(stats)}
          </p>
        </div>

        {stats && stats.totalTrades > 0 && (
          <div className="grid max-w-[760px] grid-cols-4 gap-2.5 max-[760px]:grid-cols-2">
            <div className={TILE}>
              <span className={TILE_LABEL}>Profit after fees</span>
              <span className={`${TILE_VALUE} ${stats.totalPnl >= 0 ? GAIN : LOSS}`}>
                <PnlBreakdown hoverOnly gross={stats.totalPnlGross} net={stats.totalPnl} heading={name}>
                  {fmtSignedMoney(stats.totalPnl)}
                </PnlBreakdown>
              </span>
              <span className={TILE_SUB}>Before fees: {fmtSignedMoney(stats.totalPnlGross)}</span>
            </div>
            <div className={TILE}>
              <span className={TILE_LABEL}>Win rate</span>
              <span className={`${TILE_VALUE} ${stats.winrate >= 50 ? GAIN : LOSS}`}>
                {stats.winrate.toFixed(1)}%
              </span>
              <span className={TILE_SUB}>
                {stats.wins} won · {stats.losses} lost
              </span>
            </div>
            <div className={TILE}>
              <span className={TILE_LABEL}>Trades</span>
              <span className={TILE_VALUE}>{stats.totalTrades.toLocaleString()}</span>
              <span className={TILE_SUB}>
                {first && last ? (first === last ? shortDay(first) : `${shortDay(first)} – ${shortDay(last)}`) : '—'}
              </span>
            </div>
            <div className={TILE}>
              <span className={TILE_LABEL}>Made per $1 lost</span>
              <span className={`${TILE_VALUE} ${pf === null || pf >= 1 ? GAIN : LOSS}`}>
                {pf === null ? 'No losses' : fmtMoney(pf)}
              </span>
              <span className={TILE_SUB}>Over $1 = profitable</span>
            </div>
          </div>
        )}

        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-white/55">
          <span>
            <b className="font-semibold text-white/75">Showing:</b> {scope}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {scene.fromData
              ? `Picture: one candle per trading day (last ${scene.candles}), green = profit day, red = loss day`
              : 'Picture: decoration until there are more trading days'}
          </span>
        </p>
      </div>
    </section>
  )
}
