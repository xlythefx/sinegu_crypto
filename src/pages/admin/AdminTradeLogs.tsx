import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { AlertTriangle, GitCompareArrows, Radio, RefreshCw, Timer } from 'lucide-react'
import AdminLayout from '../../components/admin/AdminLayout'
import DataState from '../../components/dashboard/DataState'
import Tabs, { type TabItem } from '../../components/ui/Tabs'
import HealthBanner from '../../components/admin/tradeLogs/HealthBanner'
import SignalStats from '../../components/admin/tradeLogs/SignalStats'
import TradeLogToolbar from '../../components/admin/tradeLogs/TradeLogToolbar'
import SignalList from '../../components/admin/tradeLogs/SignalList'
import IssuesList from '../../components/admin/tradeLogs/IssuesList'
import CompareStats from '../../components/admin/tradeLogs/compare/CompareStats'
import CompareList from '../../components/admin/tradeLogs/compare/CompareList'
import { SECTION } from '../../components/admin/tradeLogs/tradeLogClasses'
import { useApiData } from '../../hooks/useApiData'
import { useTradeLogFilters } from '../../hooks/useTradeLogFilters'
import { FEED_SOURCE } from '../../lib/feedCompare'
import { getFeedComparison, getTradeLogHealth, getTradeLogIssues, getTradeLogs } from '../../services/tradeLogs'
import { ApiError } from '../../services/api'
import type { SignalIssue } from '../../types/tradeLogs'

const TITLE = 'Signal Log'
const SUBTITLE =
  'Every signal the bot processed — long or short, entry or exit, what each account did — plus positions customers closed themselves on the exchange.'
const PER_PAGE = 10
/** The banner's window — "is anything wrong right now". */
const HEALTH_HOURS = 24

type LogView = 'signals' | 'issues' | 'compare'

/**
 * Admin → Signal Log: a health banner (last 24 h, whatever is filtered
 * below), then three views over the same filters — every signal with its
 * per-account fan-out, the problems grouped by cause with where to fix
 * them, and TradingView vs QuantLab (the same signal from the main and the
 * test feed, side by side). `?view=issues|compare` holds the second and
 * third; the default omits the param.
 *
 * Signals and Issues are fetched as their filters change, not when shown,
 * so switching between them is instant and the Issues tab can carry its
 * count. The comparison reads both feeds' whole window, so it is fetched
 * only while its tab is open.
 */
export default function AdminTradeLogs() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('view')
  const view: LogView = raw === 'issues' || raw === 'compare' ? raw : 'signals'
  const f = useTradeLogFilters()
  const offset = (f.page - 1) * PER_PAGE

  const health = useApiData(() => getTradeLogHealth(HEALTH_HOURS), [])
  const list = useApiData(
    () => getTradeLogs({ ...f.listFilters, limit: PER_PAGE, offset }),
    [f.listKey, offset],
  )
  const issues = useApiData(() => getTradeLogIssues(f.signalFilters), [f.signalKey])
  const comparing = view === 'compare'
  const comparison = useApiData(
    () => (comparing ? getFeedComparison(f.compareFilters) : Promise.resolve(null)),
    [comparing ? f.compareKey : 'off'],
  )
  const compareFiltered =
    f.exchange !== 'all' || f.side !== 'all' || f.type !== 'all' || f.ticker !== 'all' || f.datePreset !== 'all'

  const select = (next: LogView) =>
    setParams(
      (p) => {
        const out = new URLSearchParams(p)
        if (next === 'signals') out.delete('view')
        else out.set('view', next)
        return out
      },
      { replace: true },
    )

  const refresh = () => {
    health.reload()
    list.reload()
    issues.reload()
    if (comparing) comparison.reload()
  }
  const refreshing = health.loading || list.loading || issues.loading || (comparing && comparison.loading)

  const showSignalsFor = (issue: SignalIssue) => {
    f.focusIssue(issue.reasonKey, issue.account)
    select('signals')
  }

  if (list.error instanceof ApiError && list.error.status === 401) {
    return <Navigate to="/auth" replace />
  }

  const tabs: TabItem<LogView>[] = [
    { key: 'signals', label: 'Signals', Icon: Radio },
    { key: 'issues', label: 'Issues', Icon: AlertTriangle, badge: issues.data?.issues.length },
    { key: 'compare', label: `${FEED_SOURCE.main} vs ${FEED_SOURCE.test}`, Icon: GitCompareArrows },
  ]
  const tickers = list.data?.options.tickers ?? []
  const exchanges = list.data?.options.exchanges ?? []
  const reasons = list.data?.options.reasons ?? []
  const listSummary = list.data
    ? `${list.data.pagination.total.toLocaleString()} ${list.data.pagination.total === 1 ? 'row' : 'rows'}${
        list.data.summary.outsideCloses
          ? ` · ${list.data.summary.outsideCloses} closed outside the bot`
          : ''
      }`
    : undefined

  return (
    <AdminLayout title={TITLE} subtitle={SUBTITLE}>
      <HealthBanner
        data={health.data}
        loading={health.loading}
        error={health.error}
        onRetry={health.reload}
        onSeeIssues={() => select('issues')}
      />

      <div className="mb-stack flex flex-wrap items-center justify-between gap-3">
        <Tabs tabs={tabs} active={view} onChange={select} label="Signal Log views" />
        <div className="flex flex-wrap items-center gap-2">
          {/* Fill speed and price per coin, over days (2026-12-13). */}
          <Link
            to="/admin/execution"
            className="inline-flex items-center gap-[6px] rounded-[9px] py-[7px] px-3 text-[12px] font-semibold border border-border bg-surface2 text-muted transition-[border-color,color] duration-150 hover:text-text hover:border-accent"
          >
            <Timer size={13} />
            Execution quality
          </Link>
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="inline-flex items-center gap-[6px] rounded-[9px] py-[7px] px-3 text-[12px] font-semibold cursor-pointer border border-border bg-surface2 text-muted transition-[border-color,color] duration-150 disabled:opacity-50 enabled:hover:text-text enabled:hover:border-accent"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : undefined} />
            Refresh
          </button>
        </div>
      </div>

      {/* keyed re-mount replays the reveal on every view switch */}
      <div key={view} className="animate-[fadeup_0.35s_ease-out]">
        {view === 'signals' ? (
          <>
            <SignalStats summary={list.data?.summary ?? null} showSplit={!f.accountFiltersActive} />
            <TradeLogToolbar
              view="signals"
              filters={f}
              tickers={tickers}
              exchanges={exchanges}
              reasons={reasons}
              summary={listSummary}
            />
            <section className={SECTION} data-aos="fade-up" data-aos-delay="100">
              {list.data ? (
                <div
                  key={`${f.listKey}-${f.page}`}
                  className={`animate-[fadeup_0.35s_ease-out] transition-opacity duration-150 ${list.loading ? 'opacity-60' : ''}`}
                >
                  <SignalList
                    data={list.data}
                    page={f.page}
                    perPage={PER_PAGE}
                    onPage={f.setPage}
                    accountFiltersActive={f.accountFiltersActive}
                    anyFilterActive={f.activeCount > 0}
                    onClear={f.clear}
                  />
                </div>
              ) : (
                <DataState
                  loading={list.loading}
                  error={list.error}
                  onRetry={list.reload}
                  label="signal log"
                />
              )}
            </section>
          </>
        ) : view === 'compare' ? (
          <>
            <CompareStats summary={comparison.data?.summary ?? null} matchSeconds={comparison.data?.matchSeconds ?? 120} />
            <TradeLogToolbar view="compare" filters={f} tickers={tickers} exchanges={exchanges} reasons={reasons} />
            <section className={SECTION} data-aos="fade-up" data-aos-delay="100">
              {comparison.data ? (
                <div
                  key={f.compareKey}
                  className={`animate-[fadeup_0.35s_ease-out] transition-opacity duration-150 ${comparison.loading ? 'opacity-60' : ''}`}
                >
                  <CompareList data={comparison.data} anyFilterActive={compareFiltered} onClear={f.clear} />
                </div>
              ) : (
                <DataState
                  loading={comparison.loading}
                  error={comparison.error}
                  onRetry={comparison.reload}
                  label="comparison"
                />
              )}
            </section>
          </>
        ) : (
          <>
          <TradeLogToolbar
            view="issues"
            filters={f}
            tickers={tickers}
            exchanges={exchanges}
            reasons={reasons}
          />
          <section className={SECTION}>
            {issues.data ? (
              <div
                key={f.signalKey}
                className={`animate-[fadeup_0.35s_ease-out] transition-opacity duration-150 ${issues.loading ? 'opacity-60' : ''}`}
              >
                <IssuesList
                  data={issues.data}
                  from={f.range.from}
                  to={f.range.to}
                  onShowSignals={showSignalsFor}
                />
              </div>
            ) : (
              <DataState
                loading={issues.loading}
                error={issues.error}
                onRetry={issues.reload}
                label="issues"
              />
            )}
          </section>
          </>
        )}
      </div>
    </AdminLayout>
  )
}
