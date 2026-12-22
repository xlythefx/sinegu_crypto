import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import DashboardLayout from '../components/dashboard/DashboardLayout'
import DataState from '../components/dashboard/DataState'
import EquityHeroCard, { type EquityMode, type RangeKey } from '../components/dashboard/EquityHeroCard'
import MetricsRail from '../components/dashboard/MetricsRail'
import EquityByGroupCard, { type GroupKey } from '../components/dashboard/EquityByGroupCard'
import HighWaterMarkCard from '../components/dashboard/HighWaterMarkCard'
import CommissionsCard from '../components/dashboard/CommissionsCard'
import DailyPnlCalendar from '../components/dashboard/DailyPnlCalendar'
import PnlBreakdownCard from '../components/dashboard/PnlBreakdownCard'
import AssetStrip from '../components/dashboard/AssetStrip'
import CoinFilterCloud from '../components/dashboard/CoinFilterCloud'
import CoinChips from '../components/dashboard/CoinChips'
import CoinFilterSpacer from '../components/dashboard/CoinFilterSpacer'
import KeyBlockedGate from '../components/dashboard/KeyBlockedGate'
import ContactsGate from '../components/dashboard/ContactsGate'
import FeeBasisSwitch from '../components/ui/FeeBasisSwitch'
import { useApiData } from '../hooks/useApiData'
import { useSessionUser } from '../hooks/useSessionUser'
import { useExchangeFilter } from '../context/ExchangeFilterContext'
import { useDashboardCoins } from '../hooks/useDashboardCoins'
import { coinsLabel } from '../lib/dashboardCoins'
import { currentUtcMonth } from '../lib/pnlCalendar'
import { coinColorMap } from '../lib/chart'
import { EXCHANGE_META } from '../components/exchanges/meta'
import { getDashboardSummary } from '../services/dashboard'
import { getMyCoinTrading } from '../services/assets'
import { ApiError } from '../services/api'

/**
 * The trading dashboard. Every figure on it is computed server-side for the
 * exchange scope the top-bar pills select (`useExchangeFilter`): "All" pools
 * every connected venue, a venue narrows the whole page to it — the API reads
 * that venue's own tables, nothing is filtered in the browser.
 *
 * The floating coin filter (`?coins=`, 2026-12-15) narrows every TRADE figure
 * the same way, server-side; the balance, high-water mark and commissions
 * stay the whole account's and say so.
 */
export default function Dashboard() {
  const { exchange } = useExchangeFilter()
  const { coins, toggle, clear } = useDashboardCoins()
  const coinsKey = coins.join(',')
  const { data, loading, error, reload } = useApiData(
    () => getDashboardSummary(exchange, coins),
    // coinsKey stands for the list: a new array with the same coins is no change.
    [exchange, coinsKey],
  )
  // Which of the trader's coins take no new trade (the coin cards' tag). A
  // failed read just shows no tag — it never blocks the page.
  const { data: coinTrading } = useApiData(() => getMyCoinTrading(exchange), [exchange])
  const sessionUser = useSessionUser()
  // Kept here, above the re-keyed block: that block remounts on a filter
  // change to replay its reveal, which used to reset the calendar to the
  // current month and both charts to their first tab (2026-12-19).
  const [calendarMonth, setCalendarMonth] = useState(() => currentUtcMonth())
  const [heroRange, setHeroRange] = useState<RangeKey>('All')
  const [groupTab, setGroupTab] = useState<GroupKey>('asset')

  if (error instanceof ApiError && error.status === 401) {
    return <Navigate to="/auth" replace />
  }

  // Under a venue filter, "connected" is whether THIS venue has an account —
  // the summary says so; a MEXC view of a Binance-only user is an empty
  // state, not a $0.00 account. For "All", the session flag still decides
  // (only an explicit false shows the empty state — undefined means a stale
  // stored session and must render the normal connected card).
  const venueLabel = exchange === 'all' ? undefined : EXCHANGE_META[exchange].label
  const connected = data
    ? exchange === 'all'
      ? sessionUser?.has_exchange_account !== false
      : data.accounts > 0
    : true
  // Gold for real money; silver when every account in view trades test
  // funds. Since 2026-12-05 "All" leaves a demo account out when real money
  // exists, so 'mixed' only comes from an API older than that rule.
  const demoAccounts = data?.demo_accounts ?? 0
  // One colour per coin for the whole page: the chart, the coin cards and
  // the filter panel all read this map (or build the same one themselves).
  const coinColors = coinColorMap([
    ...(data?.coin_list ?? []).map((c) => c.key),
    ...(data?.by_asset ?? []).map((a) => a.id),
  ])
  const equityMode: EquityMode =
    !data || demoAccounts === 0 ? 'live' : demoAccounts >= data.accounts ? 'demo' : 'mixed'

  return (
    <DashboardLayout title="Trading Dashboard">
      {/* An account the exchange is refusing takes no trades — say so here,
          on the page people actually open, not only in settings. */}
      <KeyBlockedGate />
      {/* No Telegram / WhatsApp yet: no new exchange (existing ones keep trading). */}
      <ContactsGate />
      {data ? (
        <>
        {/* After fees by default; every figure below follows it. Outside the
            re-keyed block, so flipping it never replays the reveal. The coin
            chips beside it say the page is narrowed, with a way back. */}
        {connected && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            {coins.length > 0 ? <CoinChips coins={coins} onToggle={toggle} onClear={clear} /> : <span />}
            <FeeBasisSwitch />
          </div>
        )}
        {connected && (
          <CoinFilterCloud
            list={data.coin_list ?? []}
            coins={coins}
            onToggle={toggle}
            onClear={clear}
            busy={loading}
          />
        )}
        {/* Re-keyed on the scope so a filter change replays the reveal rather
            than hard-cutting the numbers (AOS re-inits the remounted cards). */}
        {/* Keyed on the scope the API ECHOES, not the one just asked for: the
            reveal then replays when the new figures arrive, instead of
            replaying over the old ones and cutting to the new ones after. */}
        <div
          key={`${data.exchange}-${(data.coins ?? []).join(',')}`}
          className={`animate-[fadeup_0.35s_ease-out] transition-opacity ${
            loading ? 'opacity-50 pointer-events-none' : ''
          }`}
        >
          <EquityHeroCard
            equity={data.equity}
            realizedPnl={data.realized_pnl}
            realizedPnlGross={data.realized_pnl_gross}
            unrealizedPnl={data.unrealized_pnl}
            totalPnl={data.total_pnl}
            totalPnlGross={data.total_pnl_gross}
            fees={data.fees}
            returns={data.returns}
            curve={data.equity_curve}
            connected={connected}
            emptyExchangeLabel={venueLabel}
            mode={equityMode}
            coinsLabel={connected && coins.length > 0 ? coinsLabel(coins) : undefined}
            range={heroRange}
            onRangeChange={setHeroRange}
            equityOpen={data.equity_open}
          />
          <MetricsRail metrics={data.metrics} fees={data.fees} />

          <div className="flex gap-stack mb-stack flex-wrap">
            <EquityByGroupCard
              assets={data.by_asset}
              strategies={data.by_strategy}
              group={groupTab}
              onGroupChange={setGroupTab}
              colors={coinColors}
            />
            <div className="w-[344px] max-w-[344px] grow basis-[300px] flex flex-col gap-stack max-[900px]:max-w-none max-[900px]:w-full">
              <HighWaterMarkCard value={data.hwm} wholeAccount={coins.length > 0} />
              <CommissionsCard
                total={data.commissions.total}
                rows={data.commissions.rows}
                estimate={data.commissions.estimate}
                note={data.commissions.note}
                wholeAccount={coins.length > 0}
              />
            </div>
          </div>

          <div className="flex gap-stack mb-stack flex-wrap">
            {/* The scope the summary on screen was computed for, so the
                calendar changes together with the cards above it. */}
            <DailyPnlCalendar
              exchange={data.exchange}
              coins={data.coins ?? coins}
              month={calendarMonth}
              onMonthChange={setCalendarMonth}
              onTradesChanged={reload}
            />
            <div className="w-[344px] max-w-[344px] grow basis-[300px] flex flex-col gap-stack max-[900px]:max-w-none max-[900px]:w-full">
              <PnlBreakdownCard
                breakdown={data.pnl_breakdown}
                net={data.pnl_breakdown_net}
                returns={data.returns}
              />
            </div>
          </div>

          <AssetStrip assets={data.by_asset} picked={coins} onPick={toggle} colors={coinColors} trading={coinTrading} />
          {connected && <CoinFilterSpacer />}
        </div>
        </>
      ) : (
        <DataState
          loading={loading}
          error={error}
          onRetry={reload}
          label="dashboard"
        />
      )}
    </DashboardLayout>
  )
}
