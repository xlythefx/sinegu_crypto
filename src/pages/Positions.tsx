import { useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { AlertTriangle, BarChart3, ChevronDown } from 'lucide-react'
import DashboardLayout from '../components/dashboard/DashboardLayout'
import DataState from '../components/dashboard/DataState'
import NoticeStrip from '../components/ui/NoticeStrip'
import FetchPositionsButton from '../components/positions/FetchPositionsButton'
import PnlOverview from '../components/positions/PnlOverview'
import PortfolioMetrics from '../components/positions/PortfolioMetrics'
import PositionFilters from '../components/positions/PositionFilters'
import CoinFilterCloud from '../components/dashboard/CoinFilterCloud'
import CoinChips from '../components/dashboard/CoinChips'
import CoinFilterSpacer from '../components/dashboard/CoinFilterSpacer'
import { useDashboardCoins } from '../hooks/useDashboardCoins'
import { coinKey } from '../lib/dashboardCoins'
import ActivePositionsTable from '../components/positions/ActivePositionsTable'
import ClosedPositionsTable from '../components/positions/ClosedPositionsTable'
import { toActivePosition, toClosedTrade } from '../components/positions/adapters'
import { sumTradePcts } from '../lib/periodReturn'
import Refreshing from '../components/ui/Refreshing'
import { EXCHANGE_META } from '../components/exchanges/meta'
import { useApiData } from '../hooks/useApiData'
import { useUrlFilters } from '../hooks/useUrlFilters'
import { useSessionUser } from '../hooks/useSessionUser'
import { isTester } from '../lib/roles'
import { useExchangeFilter, type ExchangeFilter } from '../context/ExchangeFilterContext'
import {
  getDashboardSummary,
  getOpenPositions,
  getPastPositions,
} from '../services/dashboard'
import { ApiError } from '../services/api'
import { afterFeeMetrics, filteredPositionStats } from '../lib/positionFilterStats'
import { strategyKey } from '../lib/tradeScope'

type Tab = 'active' | 'closed'

/** Everything the positions page needs, in one parallel fetch, under the
 *  top-bar exchange scope (the API reads that venue's tables, or all). */
async function fetchPositionsData(scope: ExchangeFilter) {
  const [summary, open, closed] = await Promise.all([
    getDashboardSummary(scope),
    getOpenPositions(scope),
    getPastPositions(scope),
  ])
  return { summary, open, closed }
}

export default function Positions() {
  // ONE exchange setting (2026-12-29): the top bar's pills and the dropdown
  // below both read and write it. They were two filters, so MEXC on top with
  // Binance in the dropdown showed $0 everywhere.
  const { exchange, setExchange } = useExchangeFilter()
  const { data, loading, stale, error, reload } = useApiData(
    () => fetchPositionsData(exchange),
    [exchange],
  )

  // The coin pick is the Dashboard's (`?coins=`, remembered per tab), so it
  // carries between the two pages; here it narrows the rows already loaded.
  const { coins, toggle: toggleCoin, clear: clearCoins, clearWith } = useDashboardCoins()
  const coinsKey = coins.join(',')
  const [showAnalytics, setShowAnalytics] = useState(false)
  const [page, setPage] = useState(1)
  // Testers drive the test feed and need a position on screen the moment a
  // signal lands — the poller takes up to 5 minutes. The API is the gate.
  const canFetch = isTester(useSessionUser()?.type)
  const [fetchError, setFetchError] = useState<string | null>(null)

  const active = useMemo(
    () => (data ? data.open.map(toActivePosition) : []),
    [data]
  )
  const closed = useMemo(
    () =>
      data
        ? data.closed.map(toClosedTrade)
        : [],
    [data]
  )
  const coinOk = useMemo(() => {
    const set = new Set(coins)
    return (ticker: string) => set.size === 0 || set.has(coinKey(ticker))
  }, [coins])
  const strategies = useMemo(
    () =>
      Array.from(
        new Set([...closed.map((t) => t.strategy), ...active.map((p) => strategyKey(p.strategy))]),
      ).sort(),
    [closed, active]
  )
  // Kept in the address, so a reload lands on the same list. A strategy the
  // exchange in view does not have reads as "All Strategies" — it used to go
  // on filtering while the dropdown said "All".
  const { filters, set: setFilter } = useUrlFilters(
    { tab: 'active', strategy: 'all' },
    { allowed: { tab: ['active', 'closed'], strategy: data ? ['all', ...strategies] : undefined } },
  )
  const tab = filters.tab as Tab
  const strategy = filters.strategy

  // Any filter starts the closed list back on its first page.
  useEffect(() => setPage(1), [exchange, coinsKey, strategy])

  const activeFiltered = useMemo(
    () =>
      active.filter(
        (p) =>
          coinOk(p.ticker) &&
          (strategy === 'all' || strategyKey(p.strategy) === strategy)
      ),
    [active, coinOk, strategy]
  )

  const closedFiltered = useMemo(
    () =>
      closed.filter(
        (t) =>
          coinOk(t.ticker) &&
          (strategy === 'all' || t.strategy === strategy)
      ),
    [closed, coinOk, strategy]
  )

  // With a chip on, the cards describe the rows the tables list — not the
  // whole account the summary was computed over. The exchange is not a chip:
  // the API already answered for it alone.
  const filtered = coins.length > 0 || strategy !== 'all'
  const stats = useMemo(() => {
    if (!data) return null
    const s = data.summary
    if (!filtered) {
      // After fees, like every row and total on this page.
      return { realized: s.realized_pnl, unrealized: s.unrealized_pnl, total: s.total_pnl, metrics: afterFeeMetrics(s.metrics) }
    }
    return filteredPositionStats(closedFiltered, activeFiltered)
  }, [data, filtered, closedFiltered, activeFiltered])
  // The closed trades' return in view (after fees, like this page): the API's
  // all-time days added, or — with a chip on — the listed trades' shares of
  // their days added, so the % always describes the rows below.
  const realizedPct = useMemo(() => {
    if (!data) return null
    return filtered ? sumTradePcts(closedFiltered) : (data.summary.returns?.all.pct ?? null)
  }, [data, filtered, closedFiltered])

  if (error instanceof ApiError && error.status === 401) {
    return <Navigate to="/auth" replace />
  }

  const clearFilters = () => {
    setExchange('all')
    clearWith(['strategy'])
  }

  if (!data || !stats) {
    return (
      <DashboardLayout title="Positions">
        <DataState
          loading={loading}
          error={error}
          onRetry={reload}
          label="positions"
        />
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout title="Positions">
      <div
        className="flex items-end justify-between gap-3 flex-wrap mb-[18px]"
        data-aos="fade-up"
      >
        <div>
          <p className="font-mono text-[11px] tracking-[0.12em] text-accent">
            TRADING ACTIVITY
          </p>
          <h1 className="font-display text-2xl font-extrabold tracking-[-0.02em] mt-1">
            Recent Trades
          </h1>
          <p className="text-[13px] text-muted mt-0.5">
            Live PNL, performance metrics, and a full history of your trades.
          </p>
        </div>
        <div className="flex items-center justify-end gap-2 flex-wrap ml-auto max-[640px]:w-full max-[640px]:justify-start max-[640px]:ml-0">
          <PositionFilters
            exchange={exchange}
            setExchange={setExchange}
            strategy={strategy}
            setStrategy={(v) => setFilter('strategy', v)}
            onClear={clearFilters}
            coinsPicked={coins.length > 0}
            strategies={strategies}
          />
          {canFetch && <FetchPositionsButton onFetched={reload} onError={setFetchError} />}
          <button
            type="button"
            className="flex items-center gap-1.5 h-9 px-3 border border-border rounded-field bg-surface text-text text-[12.5px] font-semibold cursor-pointer font-body hover:border-accent-line hover:bg-accent-soft"
            onClick={() => setShowAnalytics((v) => !v)}
          >
            <BarChart3 size={14} />
            {showAnalytics ? 'Hide Analytics' : 'Show Analytics'}
            <ChevronDown
              size={14}
              className={`transition-transform duration-300${showAnalytics ? ' rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* What the coin pick narrowed, with a way out; the panel itself floats
          on the right edge (a button bottom-right on a phone). */}
      {coins.length > 0 && (
        <div className="mb-3">
          <CoinChips coins={coins} onToggle={toggleCoin} onClear={clearCoins} />
        </div>
      )}
      <CoinFilterCloud
        list={data.summary.coin_list ?? []}
        coins={coins}
        onToggle={toggleCoin}
        onClear={clearCoins}
        note="Every trade figure and list on this page follows the coins picked. Your balance always shows the whole account. The pick carries over to your Trading Dashboard."
      />

      {fetchError && (
        <NoticeStrip icon={<AlertTriangle size={16} />} message={fetchError} tone="danger" />
      )}

      <Refreshing on={stale}>
      <PnlOverview
        realized={stats.realized}
        unrealized={stats.unrealized}
        total={stats.total}
        realizedPct={realizedPct}
      />

      {showAnalytics && (
        <PortfolioMetrics
          metrics={stats.metrics}
          trades={closedFiltered}
          balance={data.summary.equity}
          balanceHint={exchange === 'all' ? 'Total across exchanges' : `On ${EXCHANGE_META[exchange].label}`}
          returnPct={realizedPct}
        />
      )}

      <div
        className="rounded-card border border-border bg-surface px-5 py-[18px]"
        data-aos="fade-up"
        data-aos-delay="100"
      >
        <div className="flex justify-end mb-3.5">
          <div className="flex gap-[3px] bg-surface2 border border-hair rounded-seg p-1">
            {(
              [
                ['active', 'Active Positions', activeFiltered.length],
                ['closed', 'Closed Positions', closedFiltered.length],
              ] as const
            ).map(([key, label, count]) => (
              <button
                key={key}
                type="button"
                className={`font-body py-[7px] px-[13px] text-[12.5px] rounded-btn border ${
                  tab === key
                    ? 'bg-surface border-border text-text font-bold'
                    : 'border-transparent bg-transparent text-muted font-semibold'
                }`}
                onClick={() => setFilter('tab', key)}
              >
                {label}
                <span className="inline-flex items-center justify-center min-w-5 h-[18px] ml-2 px-[5px] rounded-pill bg-accent-soft border border-accent-line text-accent text-[10.5px] font-semibold font-mono">
                  {count}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* key on the filter/tab signature re-mounts the table so it replays the
            fade-slide reveal every time the category or filters change. The
            exchange is the one the figures on screen ARE for, so the reveal
            plays when the new rows arrive, not over the old ones. */}
        <div
          key={`${tab}-${data.summary.exchange}-${coinsKey}-${strategy}-${page}`}
          className="animate-[fadeup_0.35s_ease-out]"
        >
          {tab === 'active' ? (
            <ActivePositionsTable rows={activeFiltered} />
          ) : (
            <ClosedPositionsTable
              trades={closedFiltered}
              page={page}
              onPageChange={setPage}
            />
          )}
        </div>
      </div>
      </Refreshing>
      <CoinFilterSpacer />
    </DashboardLayout>
  )
}
