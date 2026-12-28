import { useCallback, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  BarChart3,
  History,
  ImageDown,
  LayoutDashboard,
  Receipt,
  Wallet,
} from 'lucide-react'
import AdminLayout from '../../components/admin/AdminLayout'
import DataState from '../../components/dashboard/DataState'
import Tabs, { type TabItem } from '../../components/ui/Tabs'
import { Segmented } from '../../components/ui/filters'
import ExchangeFilterPill, {
  type ExchangePillValue,
} from '../../components/admin/user-detail/ExchangeFilterPill'
import UserProfileHeader from '../../components/admin/user-detail/UserProfileHeader'
import UserHeaderActions from '../../components/admin/user-detail/UserHeaderActions'
import UserOverviewTab from '../../components/admin/user-detail/UserOverviewTab'
import UserPositionsTab from '../../components/admin/user-detail/UserPositionsTab'
import UserAnalyticsTab from '../../components/admin/user-detail/UserAnalyticsTab'
import UserBillingTab from '../../components/admin/user-detail/UserBillingTab'
import UserActivityTab from '../../components/admin/user-detail/UserActivityTab'
import PnlCardModal from '../../components/admin/pnl-card/PnlCardModal'
import { EXCHANGE_META } from '../../components/exchanges/meta'
import { useApiData } from '../../hooks/useApiData'
import { useSessionUser } from '../../hooks/useSessionUser'
import { isCollaborator } from '../../lib/roles'
import { usersListPath } from '../../lib/adminUsersReturn'
import {
  EXCHANGE_SCOPED,
  SCORE_PERIODS,
  exchangeInView,
  resolveUserTab,
  scorePeriod,
  type ActivitySection,
  type ScorePeriod,
  type UserTab,
} from '../../lib/userScoreboard'
import { carriedStrategy } from '../../lib/userTradesView'
import {
  getAdminUserDailyPnl,
  getAdminUserDetail,
  getAdminUserSummary,
} from '../../services/admin'
import { ApiError } from '../../services/api'
import { getAdminUserAnalytics, type AnalyticsFilters } from '../../services/analytics'

const BACK_BTN =
  'inline-flex items-center gap-[7px] py-2 px-[13px] border border-border rounded-field bg-surface text-muted text-[13px] font-semibold cursor-pointer transition-colors hover:bg-accent-soft hover:border-accent-line hover:text-accent'
const CARD_BTN =
  'inline-flex items-center gap-1.5 min-h-11 px-3.5 rounded-btn border border-accent-line bg-accent-soft text-accent text-[12.5px] font-semibold cursor-pointer transition-colors hover:bg-accent hover:text-on-accent disabled:opacity-50 disabled:cursor-not-allowed'

const TABS: TabItem<UserTab>[] = [
  { key: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { key: 'trades', label: 'Trades', Icon: Wallet },
  { key: 'analytics', label: 'Analytics', Icon: BarChart3 },
  { key: 'billing', label: 'Billing', Icon: Receipt },
  { key: 'activity', label: 'Activity', Icon: History },
]

/**
 * A read-only collaborator never sees Trades or Billing (the API 403s both),
 * and Activity holds sign-up info alone for them (every staff role's, owner,
 * 2026-10-14 — IP included).
 */
const COLLABORATOR_TABS: readonly UserTab[] = ['overview', 'analytics', 'activity']

/**
 * Admin drill-down into one user (regrouped 2026-12-28, after Dima could not
 * find how the Sub-master's new strategies and coins were doing):
 *
 *   Overview   the account in six numbers, each strategy with its coins,
 *              what is open now, then the curve, calendar, accounts, transfers
 *   Trades     open positions and closed trades, with filters
 *   Analytics  the full Performance Analytics (unchanged)
 *   Billing    fee this month, invoices, fee shares + suspend, referrals
 *   Activity   the bot's signals, the timeline, sign-up info (`?section=`)
 *
 * The tab lives in `?tab=`. The keys it replaced still open the right place
 * (`positions`, `invoices`, `timeline`, `signup` — `lib/userScoreboard`
 * `resolveUserTab`), so older links and bookmarks keep working.
 *
 * A read-only collaborator gets Overview, Analytics and Activity (sign-up
 * info), and an Overview without the cards whose reads they may not make
 * (exchange accounts, open positions, signals): those are not rendered at
 * all, so their requests never fire.
 *
 * The exchange pill is the page's DATA SCOPE, not a display filter: it goes
 * to the API as `?exchange=` on every read (summary, scoreboard, calendar,
 * positions, invoices), so "MEXC" shows exactly what the user sees under
 * their own MEXC pill. It is offered only to someone with accounts on more
 * than one exchange; for everyone else "All" is the only answer there is.
 * It lives in the address as `?venue=`, the key Analytics' own exchange filter
 * uses, so the two are one choice and a reload or Back keeps it.
 * Overview's period (`?period=7d|30d|month|all`, UTC days) narrows closed
 * trades only: the balance and open positions are always "now".
 */
export default function AdminUserDetail() {
  const { uniId = '' } = useParams<{ uniId: string }>()
  const navigate = useNavigate()
  const readOnly = isCollaborator(useSessionUser()?.type)
  const tabs = readOnly ? TABS.filter((t) => COLLABORATOR_TABS.includes(t.key)) : TABS

  // The tab lives in the URL (?tab=billing), so "Back" from an invoice's
  // page lands on the tab it was opened from, not on Overview.
  const [params, setParams] = useSearchParams()
  const wanted = resolveUserTab(params.get('tab'))
  const tab: UserTab = tabs.some((t) => t.key === wanted.tab) ? wanted.tab : 'overview'
  const rawSection = params.get('section')
  const section: ActivitySection =
    rawSection === 'signals' || rawSection === 'timeline' || rawSection === 'signup'
      ? rawSection
      : (wanted.section ?? 'signals')
  const period = scorePeriod(params.get('period'))

  const patch = (changes: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        for (const [key, value] of Object.entries(changes)) {
          if (value === null) p.delete(key)
          else p.set(key, value)
        }
        return p
      },
      { replace: true },
    )
  // The strategy last handed from Trades to Analytics (see carriedStrategy).
  const carried = useRef<string | null>(null)
  const setTab = (next: UserTab) => {
    const changes: Record<string, string | null> = { tab: next === 'overview' ? null : next, section: null }
    if (tab === 'trades' && next === 'analytics') {
      const strategy = carriedStrategy(params, carried.current)
      if (strategy) Object.assign(changes, { strats: strategy, stratMode: 'include' })
      carried.current = params.get('strategy')
    }
    patch(changes)
  }
  const setSection = (next: ActivitySection) =>
    patch({ tab: 'activity', section: next === 'signals' ? null : next })
  const setPeriod = (next: ScorePeriod) => patch({ period: next === 'all' ? null : next })

  const setExchange = (next: ExchangePillValue) => patch({ venue: next === 'all' ? null : next })
  const [cardOpen, setCardOpen] = useState(false)
  // Bumped by the header's Refresh / status actions: every fetcher below
  // depends on it, so one bump re-reads the whole page (calendar included).
  const [version, setVersion] = useState(0)
  const rereadAll = useCallback(() => setVersion((v) => v + 1), [])

  // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` is the re-read trigger
  const fetchDetail = useCallback(() => getAdminUserDetail(uniId), [uniId, version])
  const { data: user, loading, error, reload } = useApiData(fetchDetail, [
    fetchDetail,
  ])
  // One exchange (or none) leaves the pill nothing to choose between. A
  // collaborator's payload has no account list, so they keep the pill.
  const manyExchanges =
    user?.accounts === undefined || new Set(user.accounts.map((a) => a.exchange)).size > 1
  const exchange = exchangeInView(params.get('venue'), tab, manyExchanges)

  const fetchSummary = useCallback(
    () => getAdminUserSummary(uniId, exchange),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` is the re-read trigger
    [uniId, exchange, version],
  )
  const fetchDays = useCallback(
    () => getAdminUserDailyPnl(uniId, exchange),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` is the re-read trigger
    [uniId, exchange, version],
  )

  const { data: lastSummary, loading: summaryLoading } = useApiData(fetchSummary, [
    fetchSummary,
  ])
  // Until the newly picked exchange answers, the last one's figures are not shown under its name.
  const summary = lastSummary?.exchange === exchange ? lastSummary : null
  const { data: days, loading: daysLoading } = useApiData(fetchDays, [fetchDays])
  const fetchAnalytics = useCallback(
    (query: AnalyticsFilters) => getAdminUserAnalytics(uniId, query),
    [uniId],
  )

  if (error instanceof ApiError && error.status === 401) {
    return <Navigate to="/auth" replace />
  }

  // Back to the tab this person is listed under (User Management: Users / Staff),
  // with the filters the list had when it was left (2026-11-26).
  const back = () => navigate(usersListPath(user && user.type !== 'user' ? 'staff' : 'users'))

  if (!user) {
    return (
      <AdminLayout title="User Details" subtitle="Individual statistics.">
        <DataState loading={loading} error={error} onRetry={reload} label="user" />
      </AdminLayout>
    )
  }

  const scoped = manyExchanges && EXCHANGE_SCOPED.includes(tab)

  return (
    <AdminLayout
      title="User Details"
      subtitle={user.name || 'Individual statistics.'}
    >
      <div className="mb-3.5 flex flex-wrap items-start justify-between gap-3">
        <button type="button" className={BACK_BTN} onClick={back}>
          <ArrowLeft size={16} /> Back to Users
        </button>
        {!readOnly && <UserHeaderActions user={user} onChanged={rereadAll} />}
      </div>

      <UserProfileHeader
        user={user}
        referralsCount={user.referrals_count}
        actions={
          // Every staff role, collaborators included: a shareable, name-free,
          // percentage-only card built from the calendar days.
          <button type="button" className={CARD_BTN} onClick={() => setCardOpen(true)} disabled={!days || daysLoading}>
            <ImageDown size={15} aria-hidden="true" />
            P&L card
          </button>
        }
      />

      {/* tab row + what scopes the tab: the period (Overview) and the exchange */}
      <div
        className="mb-stack flex flex-wrap items-center justify-between gap-3"
        data-aos="fade-up"
        data-aos-delay="100"
      >
        <Tabs tabs={tabs} active={tab} onChange={setTab} label="User sections" />
        {(tab === 'overview' || scoped) && (
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2.5">
            {tab === 'overview' && (
              <Segmented
                value={period}
                onChange={setPeriod}
                options={SCORE_PERIODS}
                ariaLabel="Closed trades from"
              />
            )}
            {/* Analytics carries its own exchange filter; Activity has none. */}
            {scoped && <ExchangeFilterPill value={exchange} onChange={setExchange} />}
          </div>
        )}
      </div>

      <PnlCardModal
        open={cardOpen}
        onClose={() => setCardOpen(false)}
        days={days ?? {}}
        venue={exchange === 'all' ? null : EXCHANGE_META[exchange].label}
      />

      <div data-aos="fade-up" data-aos-delay="150">
        {/* keyed re-mount replays the reveal on every tab / exchange switch;
            the period updates Overview's figures in place, like Analytics */}
        <div
          key={EXCHANGE_SCOPED.includes(tab) ? `${tab}-${exchange}` : tab}
          className="animate-[fadeup_0.35s_ease-out]"
        >
          {tab === 'overview' ? (
            <UserOverviewTab
              uniId={uniId}
              user={user}
              exchange={exchange}
              period={period}
              onPeriod={setPeriod}
              summary={summary}
              summaryLoading={summaryLoading}
              days={days}
              fetchDays={fetchDays}
              readOnly={readOnly}
              manyExchanges={manyExchanges}
              version={version}
              onOpenTrades={() => setTab('trades')}
              onOpenSignals={() => setSection('signals')}
            />
          ) : tab === 'activity' ? (
            <UserActivityTab
              uniId={uniId}
              name={user.name || ''}
              section={section}
              version={version}
              onSection={setSection}
              readOnly={readOnly}
            />
          ) : tab === 'analytics' ? (
            <UserAnalyticsTab
              uniId={uniId}
              user={{ name: user.name || null, email: user.email || null }}
              fetchAnalytics={fetchAnalytics}
              withInvoices={!readOnly}
              version={version}
              accounts={readOnly ? undefined : (user.accounts ?? [])}
              trading={user.standing?.trading ?? null}
            />
          ) : tab === 'billing' ? (
            <UserBillingTab
              uniId={uniId}
              user={user}
              exchange={exchange}
              summary={summary}
              summaryLoading={summaryLoading}
              version={version}
              onUpdated={reload}
            />
          ) : (
            <UserPositionsTab
              uniId={uniId}
              exchange={exchange}
              summary={summary}
              version={version}
            />
          )}
        </div>
      </div>
    </AdminLayout>
  )
}
