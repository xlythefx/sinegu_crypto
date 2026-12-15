import { useRef } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { Dices, Gauge, Grid3x3, Info, LayoutDashboard, ListTree, Rows3, ScatterChart, Table2, Timer } from 'lucide-react'
import AdminLayout from '../../components/admin/AdminLayout'
import DataState from '../../components/dashboard/DataState'
import Tabs, { type TabItem } from '../../components/ui/Tabs'
import ExecutionOverview from '../../components/admin/execution/overview/ExecutionOverview'
import SpeedTab from '../../components/admin/execution/tabs/SpeedTab'
import HeatmapTab from '../../components/admin/execution/tabs/HeatmapTab'
import ForecastTab from '../../components/admin/execution/tabs/ForecastTab'
import FillsTab from '../../components/admin/execution/tabs/FillsTab'
import { InsightCard, EmptyNote } from '../../components/admin/insights/parts'
import ExecutionSummary from '../../components/admin/execution/ExecutionSummary'
import { SlippageChart, SpeedChart } from '../../components/admin/execution/ExecutionCharts'
import { CoinTable, PlaceTable, SizeTable, WorstFills } from '../../components/admin/execution/ExecutionTables'
import { STAGGER_REVEAL } from '../../components/admin/strategy-detail/stagger'
import {
  ActiveFilters,
  DateRangeFilter,
  FilterGroup,
  FilterPanel,
  FilterSelect,
  Segmented,
  type ActiveFilterItem,
  type FilterSelectOption,
  type SegmentedOption,
} from '../../components/ui/filters'
import { EXCHANGE_META } from '../../components/exchanges/meta'
import { useApiData } from '../../hooks/useApiData'
import { useUrlFilters } from '../../hooks/useUrlFilters'
import { getExecution } from '../../services/admin'
import { ApiError } from '../../services/api'
import { displaySymbol } from '../../lib/chart'
import { MONTH_DATE_PRESETS, dateRangeLabel, rangeFor, type DatePreset } from '../../lib/dateRange'
import { fmtMediumDate } from '../../lib/format'
import type { SlipBasis } from '../../lib/executionFills'
import type { ExecutionFeed, ExecutionFilters, ExecutionScope } from '../../types/execution'

const ROW = 'flex w-full flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-7 sm:gap-y-3.5'
const DEFAULTS = {
  exchange: 'all',
  coin: 'all',
  type: 'all',
  side: 'all',
  scope: 'all',
  feed: 'all',
  date: '30d',
  from: '',
  to: '',
}
const EXCHANGES: SegmentedOption[] = [
  { value: 'all', label: 'All', tone: 'neutral' },
  ...(['binance', 'mexc', 'bybit'] as const).map((k) => ({ value: k, label: EXCHANGE_META[k].label })),
]
const TYPES: SegmentedOption<ExecutionFilters['type']>[] = [
  { value: 'all', label: 'Both', tone: 'neutral' },
  { value: 'entry', label: 'Entries' },
  { value: 'exit', label: 'Exits' },
]
const SIDES: SegmentedOption<ExecutionFilters['side']>[] = [
  { value: 'all', label: 'Both', tone: 'neutral' },
  { value: 'long', label: 'Long', tone: 'green' },
  { value: 'short', label: 'Short', tone: 'red' },
]
const SCOPES: ExecutionScope[] = ['all', 'master', 'submaster', 'customers']
/** Every real-money feed by default (the user, 13 Dec 2026: "include submaster as everything"). */
const FEEDS: ExecutionFeed[] = ['all', 'main', 'submaster']

/**
 * "Who" (2026-12-15): the old Accounts and Signals rows in one. The
 * sub-master trades only its own signals and nobody else trades them, so
 * the two rows overlapped; every useful pair is one choice here. Still
 * `scope` + `feed` in the URL, so older links open the same view.
 */
type Who = 'all' | 'main' | 'master' | 'customers' | 'submaster'
const WHO: SegmentedOption<Who>[] = [
  { value: 'all', label: 'Everyone', tone: 'neutral' },
  { value: 'main', label: 'Master + customers' },
  { value: 'master', label: 'Master' },
  { value: 'customers', label: 'Customers' },
  { value: 'submaster', label: 'Sub-master' },
]
const WHO_FILTERS: Record<Who, { scope: ExecutionScope; feed: ExecutionFeed }> = {
  all: { scope: 'all', feed: 'all' },
  main: { scope: 'all', feed: 'main' },
  master: { scope: 'master', feed: 'all' },
  customers: { scope: 'customers', feed: 'all' },
  submaster: { scope: 'submaster', feed: 'all' },
}
function whoOf(scope: string, feed: string): Who {
  if (scope === 'master' || scope === 'customers' || scope === 'submaster') return scope
  if (feed === 'submaster') return 'submaster'
  return feed === 'main' ? 'main' : 'all'
}
/** No "All time": the API reads at most 92 days, and nothing before 25 Oct 2026. */
const PRESETS = MONTH_DATE_PRESETS.filter((p) => p.value !== 'all')

type View = 'overview' | 'speed' | 'heatmap' | 'forecast' | 'fills' | 'details'
const VIEWS: TabItem<View>[] = [
  { key: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { key: 'speed', label: 'Speed vs price', Icon: ScatterChart },
  { key: 'heatmap', label: 'Heatmap', Icon: Grid3x3 },
  { key: 'forecast', label: 'Forecast', Icon: Dices },
  { key: 'fills', label: 'Every fill', Icon: Rows3 },
  { key: 'details', label: 'Details', Icon: Table2 },
]
const VIEW_KEYS = VIEWS.map((t) => t.key)
const LINK_BTN =
  'inline-flex items-center gap-[6px] rounded-[9px] py-[7px] px-3 text-[12px] font-semibold border border-border bg-surface2 text-muted transition-[border-color,color] duration-150 hover:text-text hover:border-accent'

const labelOf = <V extends string>(options: SegmentedOption<V>[], value: string) =>
  options.find((o) => o.value === value)?.label ?? value

/**
 * Admin → Execution quality (2026-12-13): how fast orders fill after a signal
 * reaches us, and at what price against the signal, the market when it
 * arrived and the master. The API measures (ExecutionQuality, from Binance's
 * own fill receipts); this page only filters and draws. Full admins only.
 */
export default function AdminExecution() {
  // Overview (pictures, plain words) or Details (every figure): ?view=, which
  // the filters never touch, so a shared link keeps both.
  const [params, setParams] = useSearchParams()
  const asked = params.get('view') as View | null
  const view: View = asked && VIEW_KEYS.includes(asked) ? asked : 'overview'
  // Against the alert (default) or our own part: one choice for every tab, ?vs=.
  const basis: SlipBasis = params.get('vs') === 'arrival' ? 'arrival' : 'signal'
  const setParam = (key: string, value: string, fallback: string) =>
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        if (value === fallback) p.delete(key)
        else p.set(key, value)
        return p
      },
      { replace: true },
    )
  const selectView = (next: View) => setParam('view', next, 'overview')
  const selectBasis = (next: SlipBasis) => setParam('vs', next, 'signal')
  const f = useUrlFilters(DEFAULTS, {
    allowed: {
      exchange: EXCHANGES.map((o) => o.value),
      type: TYPES.map((o) => o.value),
      side: SIDES.map((o) => o.value),
      scope: SCOPES,
      feed: FEEDS,
      date: PRESETS.map((p) => p.value),
    },
  })
  const v = f.filters
  const preset = v.date as DatePreset
  const range = rangeFor(preset, { from: v.from, to: v.to })

  const query: Partial<ExecutionFilters> = {
    exchange: v.exchange,
    coin: v.coin,
    type: v.type as ExecutionFilters['type'],
    side: v.side as ExecutionFilters['side'],
    scope: v.scope as ExecutionScope,
    feed: v.feed as ExecutionFeed,
    from: range.from,
    to: range.to,
  }
  const signature = [v.exchange, v.coin, v.type, v.side, v.scope, v.feed, range.from, range.to].join('|')
  const { data, loading, error, reload } = useApiData(() => getExecution(query), [signature])

  // Replay the cards on a filter or tab change, not on the first load (AOS's).
  const who = whoOf(v.scope, v.feed)
  const shownKey = `${view}|${signature}`
  const first = useRef(shownKey)
  const changed = shownKey !== first.current

  if (error instanceof ApiError && error.status === 401) {
    return <Navigate to="/auth" replace />
  }

  const coins: FilterSelectOption[] = [
    { value: 'all', label: 'Every coin' },
    ...(data?.coins ?? []).map((c) => ({ value: c, label: displaySymbol(c) })),
  ]
  if (v.coin !== 'all' && !coins.some((c) => c.value === v.coin)) coins.push({ value: v.coin, label: displaySymbol(v.coin) })

  const chips: ActiveFilterItem[] = []
  const chip = (key: keyof typeof DEFAULTS, label: string) => chips.push({ key, label, onRemove: () => f.reset(key) })
  if (v.exchange !== 'all') chip('exchange', labelOf(EXCHANGES, v.exchange))
  if (v.coin !== 'all') chip('coin', displaySymbol(v.coin))
  if (v.type !== 'all') chip('type', labelOf(TYPES, v.type))
  if (v.side !== 'all') chip('side', labelOf(SIDES, v.side))
  if (who !== 'all') {
    chips.push({ key: 'who', label: labelOf(WHO, who), onRemove: () => f.setMany({ scope: 'all', feed: 'all' }) })
  }
  if (v.date !== '30d') {
    chips.push({ key: 'date', label: dateRangeLabel(preset, v.from, v.to), onRemove: () => f.setMany({ date: '30d', from: '', to: '' }) })
  }

  const shown = data?.filters
  const period = shown
    ? shown.from === shown.to
      ? fmtMediumDate(shown.from)
      : `${fmtMediumDate(shown.from)} – ${fmtMediumDate(shown.to)}`
    : ''
  const clipped = shown && range.from && shown.from !== range.from

  // The panel folded: every choice as one line, defaults included.
  const foldLine = [
    v.exchange === 'all' ? 'Every exchange' : labelOf(EXCHANGES, v.exchange),
    v.coin === 'all' ? 'Every coin' : displaySymbol(v.coin),
    v.type === 'all' ? 'Entries + exits' : labelOf(TYPES, v.type),
    v.side === 'all' ? 'Long + short' : labelOf(SIDES, v.side),
    labelOf(WHO, who),
    dateRangeLabel(preset, v.from, v.to),
  ].join(' · ')
  const fills = data?.fills ?? []

  return (
    <AdminLayout
      title="Execution quality"
      subtitle="How fast orders fill after a signal, and at what price."
    >
      <div className="mb-stack flex flex-wrap items-center justify-between gap-3">
        <Tabs tabs={VIEWS} active={view} onChange={selectView} label="Execution quality views" />
        <Link to="/admin/trade-logs" className={LINK_BTN}>
          <ListTree size={13} />
          Signal Log
        </Link>
      </div>

      <div className="mb-4 flex flex-col gap-3" data-aos="fade-up">
        <FilterPanel
          activeCount={chips.length}
          onClearAll={f.clear}
          fold={{ storageKey: 'pixel-alpha.execution.filters', line: foldLine }}
          summary={data ? `${data.summary.signals} signals · ${data.summary.fills} fills · ${period} (UTC)` : undefined}
        >
          <div className={ROW}>
            <FilterGroup label="Exchange">
              <Segmented size="sm" value={v.exchange} onChange={(x) => f.set('exchange', x)} options={EXCHANGES} ariaLabel="Exchange" />
            </FilterGroup>
            <FilterGroup label="Coin">
              <FilterSelect value={v.coin} onChange={(x) => f.set('coin', x)} options={coins} ariaLabel="Coin" />
            </FilterGroup>
            <FilterGroup label="Orders">
              <Segmented size="sm" value={v.type} onChange={(x) => f.set('type', x)} options={TYPES} ariaLabel="Entries or exits" />
            </FilterGroup>
            <FilterGroup label="Side">
              <Segmented size="sm" value={v.side} onChange={(x) => f.set('side', x)} options={SIDES} ariaLabel="Side" />
            </FilterGroup>
          </div>
          <div className={ROW}>
            <FilterGroup label="Who">
              <Segmented size="sm" value={who} onChange={(x) => f.setMany(WHO_FILTERS[x])} options={WHO} ariaLabel="Whose fills" />
            </FilterGroup>
            <FilterGroup label="Dates (UTC)">
              <DateRangeFilter
                preset={preset}
                from={v.from}
                to={v.to}
                presets={PRESETS}
                onChange={(d) =>
                  f.setMany(d.preset === 'custom' ? { date: d.preset, from: d.from, to: d.to } : { date: d.preset, from: '', to: '' })
                }
              />
            </FilterGroup>
          </div>
        </FilterPanel>
        {chips.length > 0 && <ActiveFilters items={chips} onClearAll={f.clear} />}
        {clipped && data && (
          <p className="rounded-row bg-surface2 px-3.5 py-2.5 text-[12.5px] text-muted">
            Showing {period}: the page reads at most 92 days, and fills are on record from {fmtMediumDate(data.coverage.first_day)}.
          </p>
        )}
      </div>

      {!data ? (
        <DataState loading={loading} error={error} onRetry={reload} label="execution figures" />
      ) : (
        <div
          key={shownKey}
          className={`${changed ? STAGGER_REVEAL : ''} transition-opacity duration-200 ${loading ? 'opacity-60' : ''}`}
          aria-busy={loading}
        >
          {data.summary.fills === 0 ? (
            <InsightCard icon={Gauge} title="Nothing to measure yet">
              <EmptyNote>
                No real-money fills matched a signal in this view. Fills reach us a few minutes after the order, so
                the last signals of today may still be on their way.
              </EmptyNote>
            </InsightCard>
          ) : view === 'overview' ? (
            <ExecutionOverview data={data} />
          ) : view === 'speed' ? (
            <SpeedTab fills={fills} basis={basis} onBasis={selectBasis} from={data.filters.from} to={data.filters.to} />
          ) : view === 'heatmap' ? (
            <HeatmapTab fills={fills} basis={basis} onBasis={selectBasis} onPickCoin={(coin) => f.set('coin', coin)} />
          ) : view === 'forecast' ? (
            <ForecastTab fills={fills} basis={basis} onBasis={selectBasis} from={data.filters.from} to={data.filters.to} />
          ) : view === 'fills' ? (
            <FillsTab fills={fills} from={data.filters.from} to={data.filters.to} />
          ) : (
            <>
              <ExecutionSummary data={data} />
              <div className="mb-4 grid grid-cols-2 items-start gap-4 max-[1100px]:grid-cols-1">
                <InsightCard icon={Timer} title="Order speed" subtitle="After the signal reached us, per UTC day">
                  <SpeedChart days={data.daily} from={data.filters.from} to={data.filters.to} />
                </InsightCard>
                <InsightCard icon={Gauge} title="Price against the signal" subtitle="Every account's fills together, per UTC day">
                  <SlippageChart days={data.daily} from={data.filters.from} to={data.filters.to} />
                </InsightCard>
              </div>
              <div className="mb-4">
                <CoinTable rows={data.by_coin} />
              </div>
              {/* Side by side only where both tables fit whole (their last column was cut off below that). */}
              <div className="mb-4 grid grid-cols-2 items-start gap-4 max-[1600px]:grid-cols-1">
                <PlaceTable rows={data.by_place} />
                <SizeTable rows={data.by_size} />
              </div>
              <div className="mb-4">
                <WorstFills rows={data.worst} />
              </div>
            </>
          )}
          <p className="mt-4 flex items-start gap-2 text-[12px] leading-relaxed text-muted">
            <Info size={14} className="mt-0.5 flex-none text-muted" />
            <span>
              Read from Binance’s own fill receipts, real money only: the master, the sub-master (on its own
              signals) and customers; test signals never ({data.coverage.measured} of {data.coverage.signals}{' '}
              signals in the view had fills to measure). Place in line and the last account count only signals
              that two or more accounts traded. A bp (basis point) is 0.01%: on a
              $1,000 order, 1 bp is 10 cents. A plus means worse for us: paid more on a buy, got less on a sale.
              “Vs the signal” includes the seconds the alert spent reaching us, which we cannot speed up; “vs the
              market on arrival” is our own part, measured from Binance’s price the moment the signal arrived
              (recorded from 13 Dec 2026, {data.coverage.with_quote} signals so far). Times run from when the
              signal reached us to the fill on Binance’s clock, so a few milliseconds either way are clock
              difference. Fills arrive a few minutes after the order. Retries are left out.{' '}
              <Link to="/admin/trade-logs" className="inline-flex items-center gap-1 font-semibold text-accent hover:underline">
                <ListTree size={13} />
                Signal Log
              </Link>
            </span>
          </p>
        </div>
      )}
    </AdminLayout>
  )
}
