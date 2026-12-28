import { useCallback, useEffect, useMemo, useState } from 'react'
import DataState from '../../dashboard/DataState'
import PnlOverview from '../../positions/PnlOverview'
import UserTradesCard, { type TradesTab } from './UserTradesCard'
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
import { CLOSED_BY_VALUES, matchesClosedBy, type ClosedByFilter } from '../../../lib/adminPositionRows'
import { coinKey, displaySymbol } from '../../../lib/chart'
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
import { coinCounts, userTradesTotals } from '../../../lib/userTradesView'
import type { AdminUserSummary } from '../../../types/admin'
import type { ExchangePillValue } from './ExchangeFilterPill'

const ROW = 'flex w-full flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-7 sm:gap-y-3.5'
const DEFAULTS = { coin: 'all', strategy: 'all', date: 'all', from: '', to: '', closedby: 'all' }

interface UserPositionsTabProps {
  uniId: string
  exchange: ExchangePillValue
  summary: AdminUserSummary | null
  /** Bumped by the page's Refresh: re-reads the lists too. */
  version: number
}

/** "Name (12)" options, most-traded first, after an "All" entry. */
function countOptions(values: string[], allLabel: string): FilterSelectOption[] {
  const counts = new Map<string, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  return [
    { value: 'all', label: allLabel },
    ...[...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([value, count]) => ({ value, label: value, count })),
  ]
}

/**
 * Trades tab: P&L tiles, a filter bar (coin, strategy, dates — 2026-12-02,
 * Dima could not find a user's trades) and the Active / Closed lists.
 *
 * The exchange pill is sent to the API rather than applied to the rows: the
 * server reads only that venue's tables, so the tiles (from the summary,
 * fetched under the same scope) and the lists describe the same money. The
 * coin / strategy / date filters narrow the rows already loaded, with the
 * same rules as Performance Analytics (`lib/tradeScope`), and live in the URL.
 * Dates narrow CLOSED trades; an open position follows the coin and, since
 * 2026-12-28, the strategy that opened it (its entry tag). "Closed by" sits on
 * the list itself and narrows closed trades too, so the boxes follow it.
 */
export default function UserPositionsTab({
  uniId,
  exchange,
  summary,
  version,
}: UserPositionsTabProps) {
  const fetchPositions = useCallback(
    () => getAdminUserPositions(uniId, exchange),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` is the re-read trigger
    [uniId, exchange, version],
  )
  const { data, loading, error, reload } = useApiData(fetchPositions, [
    fetchPositions,
  ])

  const f = useUrlFilters(DEFAULTS, { allowed: { date: DATE_PRESETS.map((p) => p.value), closedby: CLOSED_BY_VALUES } })
  // One coin whatever the exchange spells it (an older link may say LTC_USDT).
  const v = { ...f.filters, coin: f.filters.coin === 'all' ? 'all' : coinKey(f.filters.coin) }
  const preset = v.date as DatePreset
  const closedBy = v.closedby as ClosedByFilter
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
  const listed = useMemo(() => trades.filter((t) => matchesClosedBy(t, closedBy)), [trades, closedBy])

  const coinOptions = useMemo(
    () =>
      [
        { value: 'all', label: 'All coins' },
        ...coinCounts([...(data?.trades ?? []), ...(data?.positions ?? [])]).map(([value, count]) => ({
          value,
          label: displaySymbol(value),
          count,
        })),
      ] satisfies FilterSelectOption[],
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

  // Dates and "Closed by" narrow closed trades only, so a view with either is about those.
  const closedOnly = v.date !== 'all' || closedBy !== 'all'
  const [list, setList] = useState<TradesTab>(closedOnly ? 'closed' : 'active')

  // A coin or strategy picked under another exchange that this one never
  // traded is let go, rather than left on over an empty list.
  const { setMany } = f
  const lostCoin = v.coin !== 'all' && !coinOptions.some((o) => o.value === v.coin)
  const lostStrategy = v.strategy !== 'all' && !strategyOptions.some((o) => o.value === v.strategy)
  useEffect(() => {
    if (!data || exchange === 'all' || (!lostCoin && !lostStrategy)) return
    setMany({ ...(lostCoin && { coin: 'all' }), ...(lostStrategy && { strategy: 'all' }) })
  }, [data, exchange, lostCoin, lostStrategy, setMany])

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
  if (closedBy !== 'all') {
    chips.push({
      key: 'closedby',
      label: `Closed by: ${closedBy === 'outside' ? 'outside the bot' : 'the bot'}`,
      onRemove: () => f.reset('closedby'),
    })
  }
  const narrowed = chips.length > 0
  // After fees (realized_pnl is the exchange's own figure for the trade).
  const totals = userTradesTotals(listed, positions)
  const pnl = totals.realized

  return (
    <>
      {narrowed ? (
        // The boxes describe the rows listed under them (2026-12-28).
        <PnlOverview
          realized={totals.realized}
          unrealized={totals.unrealized}
          total={totals.total}
          realizedPct={totals.pct}
          hints={{
            realized: `From the ${listed.length.toLocaleString()} closed ${listed.length === 1 ? 'trade' : 'trades'} in this view`,
            unrealized: closedOnly ? 'Open right now: not narrowed by dates or “Closed by”' : 'From the open positions in this view',
          }}
        />
      ) : summary && (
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
              ? `${listed.length.toLocaleString()} of ${data.trades.length.toLocaleString()} closed trades · ${fmtSignedMoney(pnl)} after fees`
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
                onChange={(d) => {
                  if (d.preset !== 'all') setList('closed')
                  f.setMany(d.preset === 'custom' ? { date: d.preset, from: d.from, to: d.to } : { date: d.preset, from: '', to: '' })
                }}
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
        tab={list}
        onTab={setList}
        closedBy={closedBy}
        onClosedBy={(next) => f.set('closedby', next)}
        note={
          closedOnly
            ? 'Dates and “Closed by” narrow closed trades. Open positions have not closed yet, so they follow the coin and the strategy only.'
            : undefined
        }
      />
    </>
  )
}
