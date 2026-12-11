import { useMemo, useState } from 'react'
import { Info, LineChart } from 'lucide-react'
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
import { EXCHANGE_META } from '../../../exchanges/meta'
import { useApiData } from '../../../../hooks/useApiData'
import { useSizingFilters } from '../../../../hooks/useSizingFilters'
import { displaySymbol } from '../../../../lib/chart'
import { MONTH_DATE_PRESETS, dateRangeLabel } from '../../../../lib/dateRange'
import { fmtDateTimeUtc, fmtMediumDate } from '../../../../lib/format'
import {
  atMs,
  closedBetween,
  dailyCurve,
  fmtSize,
  periodIndexOf,
  sizeChoices,
  strategiesOf,
  strategyOf,
  summarize,
} from '../../../../lib/strategySizing'
import { getSizingCoins, getStrategySizing } from '../../../../services/admin'
import type { SizingCoin, SizingScope, StrategySizingData } from '../../../../types/strategySizing'
import SizingChart from './SizingChart'
import { WHAT_IF_COLOR } from './sizingShared'
import SizingCompareCard from './SizingCompareCard'
import SizingPeriodsCard, { type PeriodRow } from './SizingPeriodsCard'
import SizingRangeCard from './SizingRangeCard'

const WHO_OPTIONS: { value: SizingScope; label: string }[] = [
  { value: 'master', label: 'Master account' },
  { value: 'all', label: 'Everyone' },
]

const coinValue = (c: Pick<SizingCoin, 'exchange' | 'ticker'>) => `${c.exchange}:${c.ticker}`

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

  const coinOptions = coinList.map((c) => ({
    value: coinValue(c),
    label: displaySymbol(c.ticker) + (c.base_size === null ? ' (removed)' : ''),
    count: c.trades,
    group: EXCHANGE_META[c.exchange]?.label ?? c.exchange,
  }))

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
      <div className="flex flex-col gap-2.5">
        <FilterPanel activeCount={chips.length} onClearAll={clearAll} summary={data ? `${inRange.length.toLocaleString()} closes${inRange.length !== trades.length ? ` of ${trades.length.toLocaleString()}` : ''}` : undefined}>
          <FilterGroup label="Coin">
            <FilterSelect
              value={coin ? coinValue(coin) : ''}
              onChange={f.setCoin}
              options={coinOptions}
              ariaLabel="Coin"
            />
          </FilterGroup>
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
            <DateRangeFilter preset={f.range} from={f.from} to={f.to} onChange={f.setRange} presets={MONTH_DATE_PRESETS} />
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
          <SizeNowStrip data={data} />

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

            {points.length === 0 ? (
              <p className="rounded-row border border-dashed border-border bg-surface2 px-4 py-10 text-center text-[13px] text-muted">
                No closes on {displaySymbol(data.ticker)} in these dates.
              </p>
            ) : (
              <SizingChart
                points={points}
                changes={changesInView}
                periods={data.periods}
                start={start}
                end={end}
                unit={unit}
                whatIf={whatIf}
              />
            )}

            {/* The "what if" size: the coin's sizes so far, or any typed one. */}
            <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-hair pt-3">
              <span className="flex items-center gap-1.5 text-[12px] font-semibold text-muted">
                <span className="inline-block h-0.5 w-4 rounded" style={{ background: WHAT_IF_COLOR }} aria-hidden="true" />
                Compare with every entry at size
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
            <p className="mt-2 text-[11.5px] leading-relaxed text-faint">
              The teal line is the same closes as if every entry had been that size: each close scaled by that size ÷ the
              size it was opened at. Loss or win steps are left out, and fills are assumed the same.
            </p>
          </section>

          <div className="grid grid-cols-2 items-start gap-[18px] max-[900px]:grid-cols-1">
            <SizingCompareCard rows={rows} />
            <SizingRangeCard trades={inRange} label={rangeLabel} whatIf={whatIf} />
          </div>

          {rows.length > 0 && <SizingPeriodsCard rows={rows} whatIf={whatIf} />}
        </div>
      )}
    </div>
  )
}

/** "Size now 60 · max 180", a waiting change, and where the old sizes come from. */
function SizeNowStrip({ data }: { data: StrategySizingData }) {
  const a = data.asset
  return (
    <div className="flex flex-wrap items-start gap-x-5 gap-y-1.5 rounded-row border border-border bg-surface2 px-3.5 py-2.5 text-[12.5px]">
      <span className="font-semibold text-text">
        {a ? (
          <>
            Size now <b className="font-mono">{fmtSize(a.base_size)}</b> · max <b className="font-mono">{fmtSize(a.max_size)}</b>
            {!a.enabled && <span className="ml-1.5 text-muted">(switched off)</span>}
          </>
        ) : (
          'This coin is no longer in Trading Assets'
        )}
      </span>
      {a?.pending && (
        <span className="text-accent">
          Waiting to go live after the open position closes: size {fmtSize(a.pending.base_size)}
          {a.pending.max_size !== null && ` · max ${fmtSize(a.pending.max_size)}`}
        </span>
      )}
      {data.history_since && (
        <span className="flex items-start gap-1.5 text-muted">
          <Info size={13} className="mt-[3px] flex-none" aria-hidden="true" />
          Changes before {fmtMediumDate(data.history_since)} are read from the Signal Log (≈ the first entry at the new
          size); from then on, from the change history.
          {data.signal_log_since && ` The Signal Log starts ${fmtDateTimeUtc(data.signal_log_since)} UTC.`}
        </span>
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
