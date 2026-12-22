import { useCallback, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CircleSlash } from 'lucide-react'
import AnalyticsView from '../../analytics/AnalyticsView'
import TradingBadge from '../users/TradingBadge'
import UserAnalyticsTrades from './UserAnalyticsTrades'
import { useApiData } from '../../../hooks/useApiData'
import { getAdminUserInvoices, getAdminUserPositions, getCoinTradingStatus } from '../../../services/admin'
import type { AnalyticsFilters } from '../../../services/analytics'
import type { Analytics } from '../../../types/analytics'
import type { AdminPositionsData, AdminUserAccount, TradingVerdict } from '../../../types/admin'
import type { Invoice } from '../../../lib/billing'
import type { TradeScope } from '../../../lib/tradeScope'

interface UserAnalyticsTabProps {
  uniId: string
  user: { name: string | null; email: string | null }
  fetchAnalytics: (query: AnalyticsFilters) => Promise<Analytics>
  /**
   * False for a read-only collaborator: the API refuses them invoice reads
   * (403), so the monthly table simply has no billing column for them.
   */
  withInvoices: boolean
  /**
   * The user's exchange accounts, for the "Trades in this view" list under
   * the figures. Undefined for a read-only collaborator: the API refuses them
   * positions (403), so there is no list.
   */
  accounts?: AdminUserAccount[]
  /**
   * Is the bot trading for this person at all (`Admin\CustomerStatus`, the
   * badge in the profile header). Absent for a collaborator (it carries
   * billing). Anything but "trading" puts a banner on top of the tab.
   */
  trading?: TradingVerdict | null
}

/**
 * Where the engine still runs EXITS for an account that takes no entries:
 * paused for an unpaid invoice (exits_only), a refused key (exits still try),
 * and the deposit gate (entries only). Switched off by hand or suspended =
 * left out completely, so nothing is promised there.
 */
const EXITS_STILL_RUN = new Set<string>(['paused_unpaid', 'key_blocked', 'below_min', 'deposit_unknown'])

/**
 * A strategy's admin page narrowed to this person and this view: their
 * trades (`owner=u:<uni_id>`), the exchange, the dates, and picked coins
 * (the strategy page has no "exclude" for coins, so an exclude pick is left).
 */
function strategyPageHref(uniId: string, key: string, scope: TradeScope): string {
  const q = new URLSearchParams({ owner: `u:${uniId}` })
  if (scope.exchange && scope.exchange !== 'all') q.set('exchange', scope.exchange)
  if (scope.from || scope.to) {
    q.set('date', 'custom')
    if (scope.from) q.set('from', scope.from)
    if (scope.to) q.set('to', scope.to)
  }
  if (scope.symbolMode === 'include' && scope.symbols.length > 0) q.set('coins', scope.symbols.join(','))
  return `/admin/strategies/${encodeURIComponent(key)}?${q.toString()}`
}

/**
 * A user's Performance Analytics as the admin reads it (2026-11-10): after
 * exchange fees first, and every month beside the invoice it was billed on,
 * so "what did they make" and "what did we charge" are one line. Clicking a
 * month's fee opens that invoice's page (/admin/invoices/:id) — the same page
 * Invoice History and the Invoices tab open; "Back" returns here.
 */
export default function UserAnalyticsTab({
  uniId,
  user,
  fetchAnalytics,
  withInvoices,
  accounts,
  trading,
}: UserAnalyticsTabProps) {
  const navigate = useNavigate()
  // Which coins take no new trade for THIS person (their signals, their
  // exchanges), narrowed to the exchange the tab shows (`?venue=`).
  const [params, setParams] = useSearchParams()
  const venue = params.get('venue') ?? 'all'
  // A strategy picked on the Positions tab (`?strategy=`, its own key) is
  // carried over once, as this tab's strategy filter, so a link from there
  // opens on the same strategy (2026-12-22).
  const carried = useRef(false)
  useEffect(() => {
    if (carried.current) return
    carried.current = true
    const fromPositions = params.get('strategy')
    if (!fromPositions || fromPositions === 'all' || params.get('strats')) return
    setParams(
      (p) => {
        const next = new URLSearchParams(p)
        next.set('strats', fromPositions)
        next.set('stratMode', 'include')
        return next
      },
      { replace: true },
    )
  }, [params, setParams])
  const coins = useApiData(() => getCoinTradingStatus({ uniId, exchange: venue }), [uniId, venue])
  // Every exchange and every row once; the list narrows them to the view.
  const withTrades = accounts !== undefined
  const fetchTrades = useCallback(
    (): Promise<AdminPositionsData | null> =>
      withTrades ? getAdminUserPositions(uniId, 'all') : Promise.resolve(null),
    [uniId, withTrades],
  )
  const trades = useApiData(fetchTrades, [fetchTrades])
  // Every exchange: the analytics view narrows them to its own exchange filter.
  const fetchInvoices = useCallback(
    (): Promise<Invoice[] | null> =>
      withInvoices ? getAdminUserInvoices(uniId, 'all') : Promise.resolve(null),
    [uniId, withInvoices],
  )
  const { data: invoices } = useApiData(fetchInvoices, [fetchInvoices])

  // Demo accounts still trade (play money), so only a real stop is a banner.
  const stopped = trading && !['trading', 'demo', 'demo_only'].includes(trading.state)

  return (
    <div className="flex flex-col gap-stack">
      {/* The whole account first: when the bot is not trading for them at
          all, no coin below will move, whatever its own state. */}
      {stopped && (
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-card border border-[color-mix(in_srgb,var(--red)_35%,transparent)] bg-[color-mix(in_srgb,var(--red)_6%,transparent)] px-4 py-3 text-[13px] leading-[1.5] text-text">
          <CircleSlash size={14} className="flex-none text-red" aria-hidden="true" />
          <span className="font-bold">The bot is not trading for this account right now.</span>
          <TradingBadge verdict={trading} full />
          <span className="basis-full text-[12px] text-muted">
            No new trades on any coin until this is fixed.
            {trading && EXITS_STILL_RUN.has(trading.state) && ' Open positions still close.'}
          </span>
        </p>
      )}
      <AnalyticsView
        coinStatus={coins.data}
        fetchAnalytics={fetchAnalytics}
        sourceKey={uniId}
        showStrategyCard={false}
        capture={{ name: user.name || uniId }}
        adminView
        subpages
        strategyHref={(key, scope) => strategyPageHref(uniId, key, scope)}
        // Undefined until loaded, so the column never flashes "No invoice".
        invoices={invoices ?? undefined}
        onOpenInvoice={
          withInvoices
            ? (inv) =>
                navigate(`/admin/invoices/${inv.id}`, {
                  state: { backLabel: `Back to ${user.name || 'the profile'}` },
                })
            : undefined
        }
        renderTrades={
          accounts
            ? (scope, measuredTrades) => (
                <UserAnalyticsTrades
                  data={trades.data}
                  loading={trades.loading}
                  error={trades.error}
                  onRetry={trades.reload}
                  accounts={accounts}
                  scope={scope}
                  measuredTrades={measuredTrades}
                />
              )
            : undefined
        }
      />
    </div>
  )
}
