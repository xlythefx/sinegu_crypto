import { useCallback, useMemo } from 'react'
import DataState from '../../dashboard/DataState'
import PnlOverview from '../../positions/PnlOverview'
import UserTradesCard from './UserTradesCard'
import {
  ActiveFilters,
  DateRangeFilter,
  FilterGroup,
  FilterPanel,
  FilterSelect,
  type ActiveFilterItem,
  type FilterSelectOption,
} from '../../ui/filters'
import { useApiData } from '../../../hooks/useApiData'
import { useUrlFilters } from '../../../hooks/useUrlFilters'
import { getAdminUserPositions } from '../../../services/admin'
import { displaySymbol } from '../../../lib/chart'
import { DATE_PRESETS, dateRangeLabel, rangeFor, type DatePreset } from '../../../lib/dateRange'
import { fmtSignedMoney } from '../../../lib/format'
import {
  OPEN_SCOPE,
  positionInScope,
  scopeKey,
  strategyKey,
  tradeInScope,
  type TradeScope,
} from '../../../lib/tradeScope'
import type { AdminUserSummary } from '../../../types/admin'
import type { ExchangePillValue } from './ExchangeFilterPill'

const ROW = 'flex w-full flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-7 sm:gap-y-3.5'
const DEFAULTS = { coin: 'all', strategy: 'all', date: 'all', from: '', to: '' }

interface UserPositionsTabProps {
  uniId: string
  exchange: ExchangePillValue
  summary: AdminUserSummary | null
}

/** "LTCUSDT (12)" options, most-traded first, after an "All" entry. */
function countOptions(
  values: string[],
  allLabel: string,
  label: (v: string) => string = (v) => v,
): FilterSelectOption[] {
  const counts = new Map<string, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  return [
    { value: 'all', label: allLabel },
    ...[...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([value, count]) => ({ value, label: label(value), count })),
  ]
}

/**
 * Positions tab: P&L tiles, a filter bar (coin, strategy, dates — 2026-12-02,
 * Dima could not find a user's trades) and the Active / Closed lists.
 *
 * The exchange pill is sent to the API rather than applied to the rows: the
 * server reads only that venue's tables, so the tiles (from the summary,
 * fetched under the same scope) and the lists describe the same money. The
 * coin / strategy / date filters narrow the rows already loaded, with the
 * same rules as Performance Analytics (`lib/tradeScope`), and live in the URL.
 * Dates narrow CLOSED trades; an open position follows the coin and, since
 * 2026-12-28, the strategy that opened it (its entry tag).
 */
export default function UserPositionsTab({
  uniId,
  exchange,
  summary,
}: UserPositionsTabProps) {
  const fetchPositions = useCallback(
    () => getAdminUserPositions(uniId, exchange),
    [uniId, exchange],
  )
  const { data, loading, error, reload } = useApiData(fetchPositions, [
    fetchPositions,
  ])

  const f = useUrlFilters(DEFAULTS, { allowed: { date: DATE_PRESETS.map((p) => p.value) } })
  const v = f.filters
  const preset = v.date as DatePreset
  const range = rangeFor(preset, { from: v.from, to: v.to })

  const scope = useMemo<TradeScope>(
    () => ({
      ...OPEN_SCOPE,
      from: range.from,
      to: range.to,
      symbols: v.coin === 'all' ? [] : [v.coin],
      strategies: v.strategy === 'all' ? [] : [v.strategy],
    }),
    [range.from, range.to, v.coin, v.strategy],
  )

  const positions = useMemo(
    () =>
      (data?.positions ?? []).filter(
        (p) =>
          positionInScope(p, scope) &&
          // An API that sends no strategy on open rows leaves them all in.
          (v.strategy === 'all' || p.strategy === undefined || strategyKey(p.strategy) === v.strategy),
      ),
    [data, scope, v.strategy],
  )
  const trades = useMemo(
    () => (data?.trades ?? []).filter((t) => tradeInScope(t, scope)),
    [data, scope],
  )

  const coinOptions = useMemo(
    () =>
      countOptions(
        [...(data?.trades ?? []), ...(data?.positions ?? [])].map((t) => t.symbol.trim()),
        'All coins',
        displaySymbol,
      ),
    [data],
  )
  // Open positions count too: a strategy whose first trade is still open
  // has no closed trade to be listed by.
  const strategyOptions = useMemo(
    () =>
      countOptions(
        [
          ...(data?.trades ?? []).map((t) => strategyKey(t.strategy)),
          ...(data?.positions ?? []).filter((p) => p.strategy !== undefined).map((p) => strategyKey(p.strategy)),
        ],
        'All strategies',
      ),
    [data],
  )

  if (!data) {
    return (
      <DataState
        loading={loading}
        error={error}
        onRetry={reload}
        label="positions"
      />
    )
  }

  const chips: ActiveFilterItem[] = []
  if (v.coin !== 'all') chips.push({ key: 'coin', label: `Coin: ${displaySymbol(v.coin)}`, onRemove: () => f.reset('coin') })
  if (v.strategy !== 'all') chips.push({ key: 'strategy', label: `Strategy: ${v.strategy}`, onRemove: () => f.reset('strategy') })
  if (v.date !== 'all') {
    chips.push({
      key: 'date',
      label: dateRangeLabel(preset, v.from, v.to),
      onRemove: () => f.setMany({ date: 'all', from: '', to: '' }),
    })
  }
  const narrowed = chips.length > 0
  // realized_pnl is after fees (the exchange's own figure for the trade).
  const pnl = trades.reduce((sum, t) => sum + (t.realized_pnl ?? 0), 0)

  return (
    <>
      {summary && (
        <PnlOverview
          realized={summary.realized_pnl}
          unrealized={summary.unrealized_pnl}
          total={summary.total_pnl}
          realizedPct={summary.returns?.all.pct ?? null}
        />
      )}

      <div className="mb-stack flex flex-col gap-3">
        <FilterPanel
          activeCount={chips.length}
          onClearAll={f.clear}
          summary={
            narrowed
              ? `${trades.length.toLocaleString()} of ${data.trades.length.toLocaleString()} closed trades · ${fmtSignedMoney(pnl)} after fees`
              : `${data.trades.length.toLocaleString()} closed trades · ${fmtSignedMoney(pnl)} after fees`
          }
        >
          <div className={ROW}>
            <FilterGroup label="Coin">
              <FilterSelect value={v.coin} onChange={(x) => f.set('coin', x)} options={coinOptions} ariaLabel="Coin" />
            </FilterGroup>
            <FilterGroup label="Strategy">
              <FilterSelect
                value={v.strategy}
                onChange={(x) => f.set('strategy', x)}
                options={strategyOptions}
                ariaLabel="Strategy"
              />
            </FilterGroup>
          </div>
          <div className={ROW}>
            <FilterGroup label="Closed (UTC)">
              <DateRangeFilter
                preset={preset}
                from={v.from}
                to={v.to}
                onChange={(d) =>
                  f.setMany(d.preset === 'custom' ? { date: d.preset, from: d.from, to: d.to } : { date: d.preset, from: '', to: '' })
                }
              />
            </FilterGroup>
          </div>
        </FilterPanel>
        {narrowed && <ActiveFilters items={chips} onClearAll={f.clear} />}
      </div>

      <UserTradesCard
        positions={positions}
        trades={trades}
        viewKey={`${exchange}|${scopeKey(scope)}`}
        // A link that arrives with dates is about closed trades.
        initialTab={v.date !== 'all' ? 'closed' : 'active'}
        note={
          v.date !== 'all'
            ? 'Dates narrow closed trades. Open positions have not closed yet, so they follow the coin and the strategy only.'
            : undefined
        }
      />
    </>
  )
}
