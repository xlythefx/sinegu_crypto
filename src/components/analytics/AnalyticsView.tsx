import { useMemo, type ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import DataState from '../dashboard/DataState'
import AnalyticsFilterPanel, { type AnalyticsFilters } from './AnalyticsFilterPanel'
import PortfolioMetricsCard from './PortfolioMetricsCard'
import TradeQualityCard from './TradeQualityCard'
import RiskMetricsCard from './RiskMetricsCard'
import UnrealizedByExchangeCard from './UnrealizedByExchangeCard'
import AnalyticsKpis from './AnalyticsKpis'
import AfterFeesCard from './AfterFeesCard'
import PerformanceChartCard from './PerformanceChartCard'
import PositionDistributionCard from './PositionDistributionCard'
import DayOfWeekCard from './DayOfWeekCard'
import CapitalFlowCard from './CapitalFlowCard'
import MonthlyBreakdownCard from './MonthlyBreakdownCard'
import StrategyAnalysisCard from './StrategyAnalysisCard'
import StrategyBreakdownCard from './StrategyBreakdownCard'
import AnalyticsSkeleton from './AnalyticsSkeleton'
import Dimmable from './Dimmable'
import Capturable from '../ui/Capturable'
import FeeBasisSwitch from '../ui/FeeBasisSwitch'
import Tabs from '../ui/Tabs'
import AnalyticsFiguresStrip from './AnalyticsFiguresStrip'
import CoinsNotTradingStrip from './CoinsNotTradingStrip'
import { coinVerdict, notTradingInfo, type CoinTradingStatus } from '../../lib/coinTrading'
import { useFeeBasis } from '../../context/FeeBasisContext'
import { periodReturnOfDays } from '../../lib/periodReturn'
import { netExtremes } from '../../lib/analyticsFigures'
import { useApiData } from '../../hooks/useApiData'
import { useUrlFilters } from '../../hooks/useUrlFilters'
import type { AnalyticsFilters as AnalyticsQuery } from '../../services/analytics'
import { ApiError } from '../../services/api'
import { displaySymbol } from '../../lib/chart'
import { EXCHANGE_META, EXCHANGE_ORDER } from '../exchanges/meta'
import type { Analytics, ChipMode } from '../../types/analytics'
import type { Invoice } from '../../lib/billing'
import type { TradeScope } from '../../lib/tradeScope'

/** Toggle one value in a list, returning a new sorted list. */
function toggle(list: string[], value: string): string[] {
  const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
  return next.sort()
}

/**
 * Every filter lives in the page address (2026-12-05), so a reload, Back from
 * a strategy page or a link sent to a colleague lands on the same view — they
 * were component state and a reload dropped them. Own key names, because the
 * admin profile's Positions tab already keeps `from` / `to` / `coin` in the
 * same address. Coins are joined with "," (tickers never hold one), strategy
 * names with "|" (they are free text).
 */
const URL_DEFAULTS = {
  venue: 'all',
  since: '',
  until: '',
  coins: '',
  coinMode: 'include',
  strats: '',
  stratMode: 'include',
  view: 'summary',
}
/** The sub-pages of the admin's read of one user (`subpages`), in tab order. */
const SUB_PAGES = ['summary', 'returns', 'risk', 'coins', 'strategies', 'money', 'trades'] as const
type SubPage = (typeof SUB_PAGES)[number]
const SUB_LABEL: Record<SubPage, string> = {
  summary: 'Summary',
  returns: 'Returns',
  risk: 'Risk',
  coins: 'Coins',
  strategies: 'Strategies',
  money: 'Money',
  trades: 'Trades',
}
const URL_ALLOWED = {
  view: [...SUB_PAGES],
  venue: ['all', ...EXCHANGE_ORDER],
  coinMode: ['include', 'exclude'],
  stratMode: ['include', 'exclude'],
}
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/
const day = (raw: string) => (ISO_DAY.test(raw) ? raw : '')
const list = (raw: string, sep: string) => (raw === '' ? [] : raw.split(sep).filter(Boolean))

/** 'mexc' -> 'MEXC'; 'all' -> 'any exchange'. */
function activeExchangeLabel(exchange: string): string {
  const kind = EXCHANGE_ORDER.find((k) => k === exchange)
  return kind ? EXCHANGE_META[kind].label : 'any exchange'
}

interface AnalyticsViewProps {
  /** The request behind every figure — the trader's own, or an admin's read of one user. */
  fetchAnalytics: (query: AnalyticsQuery) => Promise<Analytics>
  /** Changes whenever `fetchAnalytics` points at different data (e.g. the uni_id). */
  sourceKey?: string
  /** Strategy Analysis self-fetches the SIGNED-IN user's trades, so only their own page shows it. */
  showStrategyCard?: boolean
  /**
   * The exchange in view, when the page owns it — the trader's top-bar pills
   * (2026-12-05: they sat above this page and changed nothing). With both
   * set, the pills and the Filters card's chips are one setting. Absent, the
   * exchange is kept in the address like every other filter (the admin's
   * read of one user, where the profile's own pill is hidden on this tab).
   */
  exchange?: string
  onExchangeChange?: (exchange: string) => void
  /**
   * Adds a "Download as PNG" button to every card, footed with this name
   * (the admin's read of one user). Absent on the trader's own page, which
   * then renders exactly as before.
   */
  capture?: { name: string }
  /**
   * The admin's read of one user (2026-11-10): a "Profit after exchange fees"
   * card on top and the month-by-month table with each month's invoice.
   * Which basis every figure LEADS with is no longer this prop but the page's
   * "Profit shown" switch (`useFeeBasis`), after fees by default for everyone
   * since 2026-11-30.
   */
  adminView?: boolean
  /**
   * The user's invoices (every exchange). The monthly table then shows each
   * month's bill beside its profit; narrowed here to the exchange in view.
   */
  invoices?: Invoice[]
  /** Opens one invoice's "how this bill was worked out". */
  onOpenInvoice?: (invoice: Invoice) => void
  /**
   * Renders the list of trades behind the figures at the bottom of the page
   * (the admin's read of one user, 2026-12-02), given the view the filters
   * pick and how many closed trades the API measured in it.
   */
  renderTrades?: (scope: TradeScope, measuredTrades: number) => ReactNode
  /**
   * Split the page into sub-pages (2026-12-15, the user's pick "A"): the
   * filters fold into one line, six key figures sit on top of every
   * sub-page, and Summary / Returns / Risk / Coins / Money / Trades are tabs
   * kept in the address (`?view=`). Same cards, same payload, nothing
   * recomputed; only where each card sits changes. The admin's read of one
   * user only — the trader's own page keeps its one long layout.
   */
  subpages?: boolean
  /**
   * A strategy's own page with this view's filters, for the Strategies
   * sub-page's "Strategy page" link (the admin's read of one user). Absent =
   * no link.
   */
  strategyHref?: (key: string, scope: TradeScope) => string
  /**
   * Which coins take no new trade for this person, and why (the admin's read
   * of one user, 2026-12-21). Marks the coin chips and the coin list, and
   * lists them in a strip above the figures. Absent = nothing marked.
   */
  coinStatus?: CoinTradingStatus | null
}

/**
 * The whole Performance Analytics page body (filters + every card), shared by
 * the trader's `/dashboard/analytics` and the admin dashboard's Master
 * Account tab, so both render one computation of the same payload.
 */
export default function AnalyticsView({
  fetchAnalytics,
  sourceKey = '',
  showStrategyCard = true,
  exchange: pageExchange,
  onExchangeChange,
  capture,
  adminView = false,
  invoices,
  onOpenInvoice,
  renderTrades,
  subpages = false,
  coinStatus = null,
  strategyHref,
}: AnalyticsViewProps) {
  /** Wrap one card in the screenshot control — only when `capture` is set. */
  const cap = (title: string, card: ReactNode) =>
    capture ? (
      <Capturable name={title} subject={capture.name}>
        {card}
      </Capturable>
    ) : (
      card
    )

  const { afterFees } = useFeeBasis()

  const url = useUrlFilters(URL_DEFAULTS, { allowed: URL_ALLOWED })
  const u = url.filters
  const exchange = pageExchange ?? u.venue
  const setExchange = (next: string) =>
    onExchangeChange ? onExchangeChange(next) : url.set('venue', next)
  const filters = useMemo<AnalyticsFilters>(
    () => ({ exchange, from: day(u.since), to: day(u.until) }),
    [exchange, u.since, u.until],
  )
  // Both chip filters open on INCLUDE: picking a ticker reads as "show me
  // this one", which is what a chip looks like it does. Exclude is the
  // deliberate second choice, one click away. (Either way no chip is selected
  // on load, so the mode changes nothing until one is.)
  const symbolList = useMemo(() => list(u.coins, ','), [u.coins])
  const strategyList = useMemo(() => list(u.strats, '|'), [u.strats])
  const symbols = useMemo(() => new Set(symbolList), [symbolList])
  const strategies = useMemo(() => new Set(strategyList), [strategyList])
  const symbolMode = u.coinMode as ChipMode
  const strategyMode = u.stratMode as ChipMode

  // Switching mode clears the selection: the same chips would silently flip
  // meaning from "hide these three" to "show only these three".
  const changeSymbolMode = (mode: ChipMode) => url.setMany({ coinMode: mode, coins: '' })
  const changeStrategyMode = (mode: ChipMode) => url.setMany({ stratMode: mode, strats: '' })
  const setDates = (from: string, to: string) => url.setMany({ since: from, until: to })
  // The Strategies sub-page narrows the whole page to one strategy; the same
  // row again clears it.
  const pickedStrategy = strategyMode === 'include' && strategyList.length === 1 ? strategyList[0] : null
  const pickStrategy = (key: string) =>
    url.setMany(pickedStrategy === key ? { strats: '' } : { strats: key, stratMode: 'include' })

  // Clearing goes back to "show only what I click" too: left on Exclude, the
  // next coin clicked was hidden instead of shown (2026-12-28).
  const clearAll = () => {
    url.setMany({ since: '', until: '', coins: '', coinMode: 'include', strats: '', stratMode: 'include' })
    setExchange('all')
  }

  // Stable primitives so the fetch only re-runs when the selection really
  // changed — the address holds them sorted, so equal views read equal.
  const symbolKey = symbolList.join('|')
  const strategyKey = strategyList.join('|')
  // The same view as one value, for the trades list under the figures.
  const scope = useMemo<TradeScope>(
    () => ({
      exchange: filters.exchange,
      from: filters.from,
      to: filters.to,
      symbols: symbolList,
      symbolMode,
      strategies: strategyList,
      strategyMode,
    }),
    [filters, symbolList, symbolMode, strategyList, strategyMode],
  )

  const { data, loading, error, reload } = useApiData(
    () =>
      fetchAnalytics({
        ...filters,
        symbols: symbolList,
        symbolMode,
        strategies: strategyList,
        strategyMode,
      }),
    [sourceKey, filters, symbolKey, symbolMode, strategyKey, strategyMode],
  )

  if (error instanceof ApiError && error.status === 401) {
    return <Navigate to="/auth" replace />
  }

  const symbolOptions = (data?.filters.available_symbols ?? []).map((value) => ({
    value,
    label: displaySymbol(value),
    flag: notTradingInfo(coinVerdict(coinStatus, value))?.sentence,
  }))
  const strategyOptions = (data?.filters.available_strategies ?? []).map((value) => ({
    value,
    label: value,
  }))

  // Narrowing to a venue with nothing connected returns a page of legitimate
  // zeros, which reads as "the filter did nothing". Say so instead.
  const scopeLabel = activeExchangeLabel(filters.exchange)
  const noAccountsInScope = !!data && data.by_exchange.every((e) => e.accounts === 0)
  // Nothing closed in this exchange / date / ticker selection: every
  // trade-derived card would be dashes and $0.00, so those are tinted down.
  const noTrades = !!data && data.trading_days === 0
  const noFlows = !!data && Object.keys(data.daily_flows).length === 0
  // A filter change keeps the current figures on screen until the new ones
  // arrive, faded, rather than blanking the page to a spinner.
  const refreshing = loading && !!data

  const extremes = afterFees && data ? netExtremes(data.daily_pnl, data.daily_pnl_net) : null
  // Total Return: the API's daily % (ReturnCalculator — each trade's P&L
  // over the balance it was sized on) added over the days in view — the Date
  // Range tile's Period Return, so the card, the tile, the calendar and every
  // admin screen show one number (one computation, 2026-12-01). Closed trades
  // only, so the dollar line beside it is realized P&L.
  // Not memoised: this sits below the 401 early return (a hook may not), and
  // it is one pass over the days in view.
  const totalReturn = data
    ? periodReturnOfDays(
        data.daily_pnl,
        data.daily_pnl_net,
        data.daily_returns,
        data.daily_capital,
        data.filters.filtered,
        data.daily_pct_filtered,
      )
    : null
  const totalReturnPct = totalReturn?.addedGross ?? null
  const totalReturnPctNet = totalReturn?.added ?? null
  // Win / loss figures and risk ratios on the basis in view (an older API
  // sends before fees only).
  // Read from the payload in hand, so the cards get a value, never a null
  // they would have to fall back from.
  const qualityOf = (d: Analytics) => (afterFees ? (d.quality_net ?? d.quality) : d.quality)
  const riskOf = (d: Analytics) => (afterFees ? (d.risk_net ?? d.risk) : d.risk)
  const invoicesInView =
    invoices === undefined
      ? undefined
      : filters.exchange === 'all'
        ? invoices
        : invoices.filter((i) => i.exchange === filters.exchange)

  const measuredTrades = data ? data.fees.trades_with_fee + data.fees.trades_without_fee : 0
  // Every card once, so the one long page and the sub-pages place the same
  // element and cannot drift apart.
  const cards = data
    ? {
        afterFeesCard: cap(
          'Profit after exchange fees',
          <AfterFeesCard
            gross={data.total_realized}
            net={data.total_realized_net}
            trades={measuredTrades}
            from={filters.from}
            to={filters.to}
            filtered={data.filters.filtered}
            feesSince={data.fees.trades_without_fee > 0 ? data.fees.since : null}
            tradesWithoutFee={data.fees.trades_without_fee}
          />,
        ),
        chart: cap(
          'Performance Analytics',
          <PerformanceChartCard
            dailyPnl={data.daily_pnl}
            dailyPnlNet={data.daily_pnl_net}
            dailyCapital={data.daily_capital}
            dailyFlows={data.daily_flows}
            dailyBalance={data.daily_balance}
            dailyUnrecordedFees={data.daily_unrecorded_fees}
            initialDeposit={data.initial_deposit}
            dailyReturns={data.daily_returns}
            dailyPctFiltered={data.daily_pct_filtered}
            filtered={data.filters.filtered}
            refreshing={refreshing}
            baseline={data.baseline}
            currentCapital={data.current_capital}
            feesSince={data.fees.trades_without_fee > 0 ? data.fees.since : null}
            from={filters.from}
            to={filters.to}
            onRangeChange={setDates}
          />,
        ),
        dayOfWeek: cap(
          'Performance by Day of Week',
          <DayOfWeekCard dayOfWeek={data.day_of_week} afterFees={afterFees} />,
        ),
        monthly: cap(
          'Monthly Performance Breakdown',
          <MonthlyBreakdownCard
            monthly={data.monthly}
            afterFees={afterFees}
            showTable={adminView}
            invoices={invoicesInView}
            onOpenInvoice={onOpenInvoice}
          />,
        ),
        capital: cap(
          'Capital Flow Summary',
          <CapitalFlowCard
            flows={data.flows}
            currentCapital={data.current_capital}
            initialDeposit={data.initial_deposit}
          />,
        ),
        kpis: cap(
          'Key Metrics',
          <AnalyticsKpis
            totalReturnPct={totalReturnPct}
            totalReturnAbs={data.total_realized}
            totalReturnAbsNet={data.total_realized_net}
            filtered={data.filters.filtered}
            avgDailyPnl={data.avg_daily_pnl}
            avgDailyPnlNet={data.avg_daily_pnl_net}
            tradingDays={data.trading_days}
            bestDay={extremes ? extremes.best : data.best_day}
            worstDay={extremes ? extremes.worst : data.worst_day}
            fees={data.fees}
            afterFees={afterFees}
            totalReturnPctNet={totalReturnPctNet}
          />,
        ),
        kpisCompact: cap(
          'Key Metrics',
          <AnalyticsKpis
            hideTotal
            totalReturnPct={totalReturnPct}
            totalReturnAbs={data.total_realized}
            totalReturnAbsNet={data.total_realized_net}
            filtered={data.filters.filtered}
            avgDailyPnl={data.avg_daily_pnl}
            avgDailyPnlNet={data.avg_daily_pnl_net}
            tradingDays={data.trading_days}
            bestDay={extremes ? extremes.best : data.best_day}
            worstDay={extremes ? extremes.worst : data.worst_day}
            fees={data.fees}
            afterFees={afterFees}
            totalReturnPctNet={totalReturnPctNet}
          />,
        ),
        portfolio: cap(
          'Portfolio Performance Metrics',
          <PortfolioMetricsCard
            quality={qualityOf(data)}
            risk={riskOf(data)}
            totalReturnAbs={data.total_realized}
            totalReturnAbsNet={data.total_realized_net}
            totalReturnPct={totalReturnPct}
            totalReturnPctNet={totalReturnPctNet}
            feesSince={data.fees.trades_without_fee > 0 ? data.fees.since : null}
            afterFees={afterFees}
          />,
        ),
        quality: cap('Trade Quality Metrics', <TradeQualityCard quality={qualityOf(data)} />),
        risk: cap(
          'Risk-Adjusted Performance',
          <RiskMetricsCard
            risk={riskOf(data)}
            realizedPnl={afterFees ? data.total_realized_net : data.total_realized}
          />,
        ),
        distribution: cap(
          'Position Distribution by Asset',
          <PositionDistributionCard bySymbol={data.by_symbol} afterFees={afterFees} coinStatus={coinStatus} />,
        ),
        strategies: cap(
          'Performance by Strategy',
          <StrategyBreakdownCard
            rows={data.by_strategy ?? []}
            afterFees={afterFees}
            picked={pickedStrategy}
            onPick={pickStrategy}
            strategyHref={strategyHref ? (key) => strategyHref(key, scope) : undefined}
          />,
        ),
        unrealized: cap(
          'Unrealized P&L by Exchange',
          <UnrealizedByExchangeCard
            byExchange={data.by_exchange}
            totalUnrealized={data.total_unrealized}
          />,
        ),
      }
    : null

  // The sub-page in view; Trades only exists when the caller can list them.
  const subPages = SUB_PAGES.filter((p) => p !== 'trades' || !!renderTrades)
  const view: SubPage = subPages.includes(u.view as SubPage) ? (u.view as SubPage) : 'summary'
  const TWO_COL = 'grid grid-cols-2 items-start gap-stack max-[900px]:grid-cols-1'
  const subPageBody = (c: NonNullable<typeof cards>): ReactNode => {
    switch (view) {
      case 'returns':
        return (
          <>
            <Dimmable dim={noTrades}>{c.monthly}</Dimmable>
            <Dimmable dim={noTrades}>{c.dayOfWeek}</Dimmable>
          </>
        )
      case 'risk':
        return (
          <div className={TWO_COL}>
            <Dimmable dim={noTrades}>{c.portfolio}</Dimmable>
            <Dimmable dim={noTrades}>{c.risk}</Dimmable>
            <Dimmable dim={noTrades}>{c.quality}</Dimmable>
          </div>
        )
      case 'coins':
        return (
          <div className={TWO_COL}>
            <Dimmable dim={noTrades}>{c.distribution}</Dimmable>
            <Dimmable dim={noAccountsInScope}>{c.unrealized}</Dimmable>
          </div>
        )
      case 'strategies':
        return <Dimmable dim={noTrades}>{c.strategies}</Dimmable>
      case 'money':
        return (
          <div className={TWO_COL}>
            <Dimmable dim={noAccountsInScope && noFlows}>{c.capital}</Dimmable>
            <Dimmable dim={noTrades}>{c.afterFeesCard}</Dimmable>
          </div>
        )
      case 'trades':
        return renderTrades?.(scope, measuredTrades)
      default:
        return (
          <div className="grid grid-cols-[minmax(0,1.75fr)_minmax(320px,1fr)] items-start gap-stack max-[1100px]:grid-cols-1">
            <Dimmable dim={noTrades && noFlows} className="min-w-0">
              {c.chart}
            </Dimmable>
            <Dimmable dim={noTrades} className="min-w-0">
              {c.kpisCompact}
            </Dimmable>
          </div>
        )
    }
  }

  return (
    <div className="flex flex-col gap-stack">
      {/* After fees by default; every card below follows it. */}
      <FeeBasisSwitch className="-mb-1" />
      <AnalyticsFilterPanel
        filters={filters}
        onExchange={setExchange}
        onFrom={(from) => setDates(from, filters.to)}
        onTo={(to) => setDates(filters.from, to)}
        onClearDates={() => setDates('', '')}
        symbolOptions={symbolOptions}
        symbols={symbols}
        symbolMode={symbolMode}
        onSymbolToggle={(value) => url.set('coins', toggle(symbolList, value).join(','))}
        onSymbolMode={changeSymbolMode}
        onSymbolsClear={() => changeSymbolMode('include')}
        strategyOptions={strategyOptions}
        strategies={strategies}
        strategyMode={strategyMode}
        onStrategyToggle={(value) => url.set('strats', toggle(strategyList, value).join('|'))}
        onStrategyMode={changeStrategyMode}
        onStrategiesClear={() => changeStrategyMode('include')}
        onClearAll={clearAll}
        foldable={subpages}
      />

      {data ? (
        // Deliberately not re-keyed or animated on a filter change: the
        // figures update in place, so clicking a filter never replays a reveal.
        <div
          className={`relative flex flex-col gap-stack transition-opacity duration-200 ${
            refreshing ? 'opacity-60' : ''
          }`}
          aria-busy={refreshing || undefined}
        >
          {refreshing && (
            <span className="pointer-events-none absolute left-1/2 -top-2 z-10 -translate-x-1/2 inline-flex items-center gap-2 rounded-pill border border-accent-line bg-surface px-3 py-1 text-[11.5px] font-bold text-accent shadow-[0_6px_20px_rgba(0,0,0,0.35)]">
              <span className="h-3 w-3 rounded-full border-2 border-accent-line border-t-accent animate-spin" />
              Updating…
            </span>
          )}
          {noAccountsInScope ? (
            <p className="rounded-card border border-border bg-surface2 px-4 py-3 text-[13px] text-muted">
              {filters.exchange === 'all'
                ? 'No exchange accounts connected yet — every figure below is zero until you connect one.'
                : `No ${scopeLabel} account connected, so every figure below is zero. Pick another exchange, or connect ${scopeLabel} from Exchange Accounts.`}
            </p>
          ) : (
            noTrades && (
              <p className="rounded-card border border-border bg-surface2 px-4 py-3 text-[13px] text-muted">
                No closed trades in this view, so the trade figures below are dimmed. Widen the
                dates or clear a ticker or strategy filter.
              </p>
            )
          )}
          {/* Coins that take no new trade for this person (2026-12-21): on the
              Summary and Coins pages, where coins are read. */}
          {coinStatus && (!subpages || view === 'summary' || view === 'coins') && (
            <CoinsNotTradingStrip symbols={data.filters.available_symbols ?? []} status={coinStatus} />
          )}
          {subpages && cards ? (
            <>
              <AnalyticsFiguresStrip
                gross={data.total_realized}
                net={data.total_realized_net}
                returnPct={totalReturnPct}
                returnPctNet={totalReturnPctNet}
                quality={qualityOf(data)}
                risk={riskOf(data)}
                fees={data.fees}
                trades={measuredTrades}
                afterFees={afterFees}
              />
              <Tabs
                label="Analytics sections"
                tabs={subPages.map((key) => ({
                  key,
                  label:
                    key === 'trades'
                      ? `${SUB_LABEL[key]} · ${measuredTrades.toLocaleString('en-US')}`
                      : SUB_LABEL[key],
                }))}
                active={view}
                onChange={(key) => url.set('view', key)}
              />
              {/* Re-keyed on the sub-page only: switching section replays the
                  reveal, a filter change still updates the figures in place. */}
              <div
                key={view}
                className="flex min-w-0 flex-col gap-stack animate-[fadeup_0.35s_ease-out]"
              >
                {subPageBody(cards)}
              </div>
            </>
          ) : (
            cards && (
              <>
                {adminView && <Dimmable dim={noTrades}>{cards.afterFeesCard}</Dimmable>}
                {/* Two columns (2026-12-09, layout C): the charts on the left, the
                    figures on the right. Under 1100px the columns dissolve
                    (`contents`) and every card takes its place in one column by
                    `order`: the figures first, then the chart, the ratios, coins,
                    weekdays, months, open positions, money in and out, strategies. */}
                <div className="grid grid-cols-[minmax(0,1.75fr)_minmax(320px,1fr)] items-start gap-stack max-[1100px]:flex max-[1100px]:flex-col">
                  <div className="flex min-w-0 flex-col gap-stack max-[1100px]:contents">
                    {/* Its Deposits & Withdrawals tab has something to show even
                        without a trade, so it dims only when both are empty. */}
                    <Dimmable dim={noTrades && noFlows} className="max-[1100px]:order-2">
                      {cards.chart}
                    </Dimmable>
                    <Dimmable dim={noTrades} className="max-[1100px]:order-5">
                      {cards.dayOfWeek}
                    </Dimmable>
                    <Dimmable dim={noTrades} className="max-[1100px]:order-6">
                      {cards.monthly}
                    </Dimmable>
                    <Dimmable dim={noAccountsInScope && noFlows} className="max-[1100px]:order-8">
                      {cards.capital}
                    </Dimmable>
                    {/* Self-fetches the user's trades, then narrows them to the same
                        view as every card. */}
                    {showStrategyCard && (
                      <div className="min-w-0 max-[1100px]:order-9">
                        <StrategyAnalysisCard scope={scope} />
                      </div>
                    )}
                  </div>
                  <div className="flex min-w-0 flex-col gap-stack max-[1100px]:contents">
                    <Dimmable dim={noTrades} className="max-[1100px]:order-1">
                      {cards.kpis}
                    </Dimmable>
                    <Dimmable dim={noTrades} className="max-[1100px]:order-3 gap-stack">
                      {cards.portfolio}
                      {cards.quality}
                      {cards.risk}
                    </Dimmable>
                    <Dimmable dim={noTrades} className="max-[1100px]:order-4">
                      {cards.distribution}
                    </Dimmable>
                    {/* Open positions, not closed trades — dims only with no account. */}
                    <Dimmable dim={noAccountsInScope} className="max-[1100px]:order-7">
                      {cards.unrealized}
                    </Dimmable>
                  </div>
                </div>
                {renderTrades?.(scope, measuredTrades)}
              </>
            )
          )}
        </div>
      ) : loading ? (
        <AnalyticsSkeleton />
      ) : (
        <>
          <DataState loading={false} error={error} onRetry={reload} label="analytics" />
          {/* Its own request: still worth showing when the figures failed. */}
          {showStrategyCard && <StrategyAnalysisCard scope={scope} />}
        </>
      )}
    </div>
  )
}
