import { useCallback, useMemo, useState } from 'react'
import { GraduationCap, HelpCircle, LineChart } from 'lucide-react'
import DataState from '../../../dashboard/DataState'
import {
  ActiveFilters,
  DateRangeFilter,
  FilterGroup,
  FilterPanel,
  FilterSelect,
  Segmented,
  type ActiveFilterItem,
} from '../../../ui/filters'
import { useApiData } from '../../../../hooks/useApiData'
import { useSizingFilters } from '../../../../hooks/useSizingFilters'
import { displaySymbol } from '../../../../lib/chart'
import { MONTH_DATE_PRESETS, dateRangeLabel } from '../../../../lib/dateRange'
import { fmtSignedMoney, fmtSignedPct } from '../../../../lib/format'
import {
  atMs,
  closedBetween,
  type CurvePoint,
  dailyCurve,
  fmtSize,
  periodIndexOf,
  sizeChoices,
  strategiesOf,
  strategyOf,
  summarize,
} from '../../../../lib/strategySizing'
import { getSizingCoins, getStrategySizing } from '../../../../services/admin'
import type { SizingCoin, SizingScope } from '../../../../types/strategySizing'
import CoinPickerModal from './CoinPickerModal'
import SizingCoinHeader from './SizingCoinHeader'
import SizingGuideModal from './SizingGuideModal'
import SizingChart from './SizingChart'
import { GUIDE_SEEN_KEY, WHAT_IF_COLOR, coinValue, type GuideStep } from './sizingShared'
import SizingCompareCard from './SizingCompareCard'
import SizingPeriodsCard, { type PeriodRow } from './SizingPeriodsCard'
import SizingRangeCard from './SizingRangeCard'

const WHO_OPTIONS: { value: SizingScope; label: string }[] = [
  { value: 'master', label: 'Master account' },
  { value: 'all', label: 'Everyone' },
]

/** The coin in the URL, else the most traded one on Binance (then anywhere). */
function pickCoin(value: string, coins: SizingCoin[]): SizingCoin | null {
  const hit = coins.find((c) => coinValue(c) === value)
  if (hit) return hit
  const ranked = [...coins].sort((a, b) => b.trades - a.trades)
  return ranked.find((c) => c.exchange === 'binance' && c.trades > 0) ?? ranked[0] ?? null
}

/**
 * Strategies → Sizing (2026-12-11, Dima): pick a coin and see its result with
 * a line at every size change an admin made, what each size made, the dates
 * you pick, and the same closes at one "what if" size. Master account by
 * default, or everyone's money weighted by size.
 */
export default function SizingTab() {
  const f = useSizingFilters()
  const [unit, setUnit] = useState<'pct' | 'usd'>('pct')
  const [picking, setPicking] = useState(false)
  const [guide, setGuide] = useState<GuideStep | null>(null)
  const [guideSeen, setGuideSeen] = useState(() => {
    try {
      return localStorage.getItem(GUIDE_SEEN_KEY) === '1'
    } catch {
      return true
    }
  })
  const closePicker = useCallback(() => setPicking(false), [])
  const closeGuide = useCallback(() => setGuide(null), [])
  const openGuide = (step: GuideStep) => {
    setGuide(step)
    setGuideSeen(true)
  }
  const coins = useApiData(getSizingCoins)
  const coinList = useMemo(() => coins.data ?? [], [coins.data])
  const coin = pickCoin(f.coin, coinList)

  const sizing = useApiData(
    () => (coin ? getStrategySizing(coin.exchange, coin.ticker, f.who) : Promise.resolve(null)),
    [coin?.exchange, coin?.ticker, f.who],
  )
  const data = sizing.data

  const strategies = useMemo(() => strategiesOf(data?.trades ?? []), [data])
  const strat = strategies.includes(f.strat) ? f.strat : ''
  const trades = useMemo(
    () => (data?.trades ?? []).filter((t) => !strat || strategyOf(t) === strat),
    [data, strat],
  )

  const current = data?.asset?.base_size ?? data?.periods.at(-1)?.base_size ?? null
  const parsed = Number(f.ifsize)
  const whatIf = f.ifsize === 'off' ? null : f.ifsize !== '' && parsed > 0 ? parsed : current
  const choices = sizeChoices(data?.periods ?? [], current)

  const rows: PeriodRow[] = useMemo(() => {
    if (!data) return []
    const buckets = data.periods.map(() => [] as typeof trades)
    for (const t of trades) buckets[periodIndexOf(t, data.periods)]?.push(t)
    return data.periods.map((p, i) => ({
      period: p,
      change: data.changes.find((c) => c.at === p.from) ?? null,
      stats: summarize(buckets[i], whatIf),
    }))
  }, [data, trades, whatIf])

  const inRange = useMemo(() => closedBetween(trades, f.from, f.to), [trades, f.from, f.to])
  const points = useMemo(() => dailyCurve(inRange, whatIf), [inRange, whatIf])
  const now = Date.now()
  const firstAt = Math.min(
    ...[data?.periods[0]?.from, trades[0]?.closed_at].filter((v): v is string => !!v).map(atMs),
    now,
  )
  const start = f.from ? Date.parse(`${f.from}T00:00:00Z`) : firstAt
  const end = f.to ? Math.min(now, Date.parse(`${f.to}T23:59:59Z`)) : now
  const changesInView = (data?.changes ?? []).filter((c) => atMs(c.at) >= start && atMs(c.at) <= end)

  const chips: ActiveFilterItem[] = [
    ...(f.who !== 'master' ? [{ key: 'who', label: 'Trades: everyone', onRemove: () => f.setWho('master') }] : []),
    ...(strat ? [{ key: 'strat', label: `Strategy: ${strat}`, onRemove: () => f.setStrat('') }] : []),
    ...(f.rangeActive
      ? [{ key: 'range', label: `Dates: ${dateRangeLabel(f.range, f.from, f.to)}`, onRemove: f.resetRange }]
      : []),
  ]
  const clearAll = () => {
    f.setWho('master')
    f.setStrat('')
    f.resetRange()
  }

  const rangeLabel = f.rangeActive ? dateRangeLabel(f.range, f.from, f.to) : 'All time'
  const whoLabel = f.who === 'master' ? 'Master account' : 'Everyone, each account weighted by its money'

  return (
    <div className="flex flex-col gap-[18px]">
      {coin && (
        <SizingCoinHeader
          coin={coin}
          who={f.who}
          data={data && coinValue(data) === coinValue(coin) ? data : null}
          onOpen={() => setPicking(true)}
        />
      )}
      <div className="flex flex-col gap-2.5">
        <FilterPanel activeCount={chips.length} onClearAll={clearAll} summary={data ? `${inRange.length.toLocaleString()} closes${inRange.length !== trades.length ? ` of ${trades.length.toLocaleString()}` : ''}` : undefined}>
          <FilterGroup label="Whose trades">
            <Segmented size="sm" value={f.who} onChange={f.setWho} options={WHO_OPTIONS} ariaLabel="Whose trades" />
          </FilterGroup>
          {strategies.length > 1 && (
            <FilterGroup label="Strategy">
              <FilterSelect
                value={strat}
                onChange={f.setStrat}
                options={[{ value: '', label: 'All strategies' }, ...strategies.map((s) => ({ value: s, label: s }))]}
                ariaLabel="Strategy"
              />
            </FilterGroup>
          )}
          <FilterGroup label="Dates (UTC)">
            <DateRangeFilter preset={f.range} from={f.typed.from} to={f.typed.to} onChange={f.setRange} presets={MONTH_DATE_PRESETS} />
          </FilterGroup>
        </FilterPanel>
        <ActiveFilters items={chips} onClearAll={clearAll} />
      </div>

      {!coins.data || !data ? (
        <DataState
          loading={coins.loading || sizing.loading}
          error={coins.error ?? sizing.error}
          onRetry={coins.error ? coins.reload : sizing.reload}
          label="sizing"
        />
      ) : (
        <div key={`${coinValue(data)}|${f.who}|${strat}|${f.range}|${f.from}|${f.to}`} className="flex flex-col gap-[18px] animate-[fadeup_0.35s_ease-out]">
          <section className="rounded-card border border-border bg-surface p-card">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="grid h-7 w-7 flex-none place-items-center rounded-[9px] border border-accent-line bg-accent-soft text-accent">
                  <LineChart size={15} />
                </span>
                <div>
                  <div className="font-display text-[15px] font-extrabold">
                    {displaySymbol(data.ticker)} result at each size
                  </div>
                  <div className="mt-px text-[12px] text-muted">
                    {whoLabel} · after fees · {rangeLabel} · dashed lines = size changes (UTC)
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openGuide('line')}
                  className="relative flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-pill border border-border bg-surface2 px-3 text-[12px] font-semibold text-text transition-colors hover:border-accent-line"
                >
                  <GraduationCap size={14} className="text-accent" aria-hidden="true" />
                  How to read this
                  {!guideSeen && (
                    <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-accent" aria-hidden="true" />
                  )}
                </button>
                <Segmented
                  size="sm"
                  value={unit}
                  onChange={setUnit}
                  options={[
                    { value: 'pct', label: '%' },
                    { value: 'usd', label: '$' },
                  ]}
                  ariaLabel="Show the result in"
                />
              </div>
            </div>

            {points.length === 0 ? (
              <p className="rounded-row border border-dashed border-border bg-surface2 px-4 py-10 text-center text-[13px] text-muted">
                No closes on {displaySymbol(data.ticker)} in these dates.
              </p>
            ) : (
              <>
                <SizingLegend last={points[points.length - 1]} unit={unit} whatIf={whatIf} changes={changesInView.length} />
                <SizingChart
                  points={points}
                  changes={changesInView}
                  periods={data.periods}
                  start={start}
                  end={end}
                  unit={unit}
                  whatIf={whatIf}
                />
              </>
            )}

            {/* The "what if" size: the coin's sizes so far, or any typed one. */}
            <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-hair pt-3">
              <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-text">
                <span className="inline-block w-4 border-t-2 border-dashed" style={{ borderColor: WHAT_IF_COLOR }} aria-hidden="true" />
                What if every entry was size
                <button
                  type="button"
                  onClick={() => openGuide('whatif')}
                  className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:bg-surface2 hover:text-accent"
                  aria-label="What is the teal line?"
                >
                  <HelpCircle size={15} />
                </button>
              </span>
              <Segmented
                size="sm"
                value={whatIf === null ? 'off' : String(whatIf)}
                onChange={(v) => f.setIfSize(v === String(current) ? '' : v)}
                options={[
                  { value: 'off', label: 'Off' },
                  ...choices.map((s) => ({ value: String(s), label: s === current ? `${fmtSize(s)} (now)` : fmtSize(s) })),
                ]}
                ariaLabel="What if size"
              />
              <WhatIfInput key={String(whatIf)} initial={whatIf} onApply={(v) => f.setIfSize(v)} />
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">
              {whatIf === null
                ? 'Pick a size to draw the teal line: the same closes, as if every entry had been that size.'
                : `Teal = the same closes, each resized to ${fmtSize(whatIf)} (a trade opened at ${fmtSize(whatIf * 2)} counts half). Same balance and prices; streak steps ignored.`}{' '}
              <button
                type="button"
                onClick={() => openGuide('whatif')}
                className="cursor-pointer font-semibold text-accent underline-offset-2 hover:underline"
              >
                How it works
              </button>
            </p>
          </section>

          <div className="grid grid-cols-2 items-start gap-[18px] max-[900px]:grid-cols-1">
            <SizingCompareCard rows={rows} />
            <SizingRangeCard trades={inRange} label={rangeLabel} whatIf={whatIf} />
          </div>

          {rows.length > 0 && <SizingPeriodsCard rows={rows} whatIf={whatIf} />}
        </div>
      )}

      <CoinPickerModal
        open={picking}
        coins={coinList}
        who={f.who}
        value={coin ? coinValue(coin) : ''}
        onPick={f.setCoin}
        onClose={closePicker}
      />
      {data && (
        <SizingGuideModal
          open={guide !== null}
          startAt={guide ?? 'line'}
          onClose={closeGuide}
          ticker={data.ticker}
          who={f.who}
          trades={inRange}
          changes={changesInView}
          size={whatIf ?? current}
          historySince={data.history_since}
        />
      )}
    </div>
  )
}

/** A size not in the list: typed, applied on Enter or "Show". */
function WhatIfInput({ initial, onApply }: { initial: number | null; onApply: (v: string) => void }) {
  const [text, setText] = useState(initial === null ? '' : fmtSize(initial))
  const n = Number(text)
  const valid = text.trim() !== '' && n > 0 && Number.isFinite(n)
  return (
    <form
      className="flex items-center gap-1.5"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) onApply(String(n))
      }}
    >
      <input
        type="number"
        inputMode="decimal"
        min="0"
        step="any"
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="Other size"
        placeholder="Other"
        className="h-8 w-[84px] rounded-field border border-border bg-surface px-2.5 font-mono text-[12.5px] text-text outline-none focus:border-accent-line"
      />
      <button
        type="submit"
        disabled={!valid}
        className="h-8 cursor-pointer rounded-btn border border-accent-line bg-accent-soft px-3 text-[12px] font-bold text-accent transition-colors hover:bg-accent hover:text-on-accent disabled:cursor-not-allowed disabled:opacity-50"
      >
        Show
      </button>
    </form>
  )
}

/** What each line is, with where it ends — the two figures the chart compares. */
function SizingLegend({
  last,
  unit,
  whatIf,
  changes,
}: {
  last: CurvePoint
  unit: 'pct' | 'usd'
  whatIf: number | null
  changes: number
}) {
  const fmt = (v: number) => (unit === 'pct' ? fmtSignedPct(v, 2) : fmtSignedMoney(v))
  const actual = unit === 'pct' ? last.pct : last.pnl
  const other = unit === 'pct' ? last.whatIfPct : last.whatIfPnl
  const tone = (v: number) => (v < 0 ? 'text-red' : 'text-green')
  return (
    <div className="mb-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12px] text-muted">
      <span className="flex items-center gap-1.5">
        <span className="inline-block w-4 border-t-[2.5px] border-accent" aria-hidden="true" />
        As it happened
        <b className={`font-mono font-bold ${tone(actual)}`}>{fmt(actual)}</b>
      </span>
      {whatIf !== null && (
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-4 border-t-2 border-dashed" style={{ borderColor: WHAT_IF_COLOR }} aria-hidden="true" />
          If every entry was {fmtSize(whatIf)}
          <b className={`font-mono font-bold ${tone(other)}`}>{fmt(other)}</b>
        </span>
      )}
      {changes > 0 && (
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 border-l-[1.5px] border-dashed border-accent" aria-hidden="true" />
          Size change
        </span>
      )}
    </div>
  )
}
