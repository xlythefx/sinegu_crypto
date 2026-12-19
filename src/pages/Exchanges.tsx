import { useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import {
  BarChart3,
  Building2,
  Link2,
  Lock,
  Plus,
  ShieldCheck,
  Zap,
} from 'lucide-react'
import DashboardLayout from '../components/dashboard/DashboardLayout'
import DataState from '../components/dashboard/DataState'
import ConfirmModal from '../components/ui/ConfirmModal'
import ExchangeAccountCard from '../components/exchanges/ExchangeAccountCard'
import ExchangeLogo from '../components/exchanges/ExchangeLogo'
import RenameAccountModal from '../components/exchanges/RenameAccountModal'
import {
  EXCHANGE_META,
  EXCHANGE_ORDER,
  exchangeOf,
} from '../components/exchanges/meta'
import { useApiData } from '../hooks/useApiData'
import { useSessionUser } from '../hooks/useSessionUser'
import {
  deleteExchangeAccount,
  getExchangeAccountsWithMeta,
} from '../services/exchanges'
import { ApiError, getApiErrorMessage } from '../services/api'
import { canConnectExchanges } from '../lib/accountStatus'
import { updateStoredUser } from '../lib/session'
import type { ExchangeAccount, ExchangeKind } from '../types/exchanges'

type Filter = 'all' | ExchangeKind

const FILTER_ORDER: Filter[] = ['all', ...EXCHANGE_ORDER]

/** Rounded pill CTA — "Connect exchange". Links to the wizard page. */
const CONNECT_BTN =
  'inline-flex h-[38px] items-center gap-[7px] rounded-pill bg-accent px-4 text-[13px] font-bold text-on-accent shadow-[0_10px_24px_var(--glow)] transition-[filter] hover:brightness-[1.06]'

/** The same pill, inert — shown while the account is still waiting on approval. */
const CONNECT_BTN_LOCKED =
  'inline-flex h-[38px] cursor-not-allowed items-center gap-[7px] rounded-pill border border-border bg-surface2 px-4 text-[13px] font-bold text-faint'

const PENDING_HINT = 'You can connect an exchange once an admin approves your account.'

const EMPTY_FEATURES = [
  { icon: Link2, label: 'API connection' },
  { icon: Zap, label: 'Real-time data' },
  { icon: BarChart3, label: 'Analytics' },
  { icon: ShieldCheck, label: 'Secure & encrypted' },
]

export default function Exchanges() {
  const sessionUser = useSessionUser()
  const { data, loading, error, reload } = useApiData(getExchangeAccountsWithMeta)
  // A pending account is refused by the API, so the wizard is not offered —
  // the strip above the page already says why.
  const canConnect = canConnectExchanges(sessionUser?.status)

  const [filter, setFilter] = useState<Filter>('all')
  const [renameTarget, setRenameTarget] = useState<ExchangeAccount | null>(null)
  const [disconnectTarget, setDisconnectTarget] =
    useState<ExchangeAccount | null>(null)
  const [disconnecting, setDisconnecting] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  /**
   * Rows updated in place by a manual balance refresh. Patched rather than
   * reloaded because `useApiData.reload()` flips `loading` back on, which would
   * swap the whole grid for skeletons just to change one number.
   */
  const [refreshed, setRefreshed] = useState<Record<string, ExchangeAccount>>({})

  // Ids repeat across the per-exchange tables, so the patch map is keyed by
  // (exchange, id), never by id alone.
  const accounts = useMemo(
    () => (data?.accounts ?? []).map((a) => refreshed[`${exchangeOf(a)}:${a.id}`] ?? a),
    [data, refreshed],
  )

  /** The address a user must allow-list when their key blocks us. */
  const serverIp = data?.serverIp ?? null

  const counts = useMemo<Record<Filter, number>>(() => {
    const byKind: Record<Filter, number> = { all: accounts.length, binance: 0, bybit: 0, mexc: 0 }
    for (const account of accounts) byKind[exchangeOf(account)] += 1
    return byKind
  }, [accounts])

  const filtered =
    filter === 'all' ? accounts : accounts.filter((a) => exchangeOf(a) === filter)

  if (error instanceof ApiError && error.status === 401) {
    return <Navigate to="/auth" replace />
  }

  const handleDisconnect = async () => {
    // A second click while the first is in flight sent a second DELETE, which
    // answered 404 and printed "Account not found" over a disconnect that
    // had worked.
    if (!disconnectTarget || disconnecting) return
    setDisconnecting(true)
    setActionError(null)
    try {
      await deleteExchangeAccount(disconnectTarget)
      // One account per EXCHANGE, so the onboarding nudges only come back once
      // the last venue is gone — sync the session flag accordingly.
      if (accounts.length <= 1) updateStoredUser({ has_exchange_account: false })
      setDisconnectTarget(null)
      setRefreshed({})
      reload()
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to disconnect account.'))
      setDisconnectTarget(null)
    } finally {
      setDisconnecting(false)
    }
  }

  if (!data) {
    return (
      <DashboardLayout title="Exchange Accounts" exchangeFilter={false}>
        <DataState
          loading={loading}
          error={error}
          onRetry={reload}
          label="exchange accounts"
        />
      </DashboardLayout>
    )
  }

  // The top bar's exchange pills scope the dashboard's reads; this page lists
  // every venue and has its own filter below, so the top bar shows only the
  // theme toggle and the avatar here.
  return (
    <DashboardLayout title="Exchange Accounts" exchangeFilter={false}>
      <div
        className="mb-[18px] flex flex-wrap items-end justify-between gap-3"
        data-aos="fade-up"
      >
        <div>
          <p className="font-mono text-[11px] tracking-[0.12em] text-accent">
            CONNECTED EXCHANGES
          </p>
          <h1 className="mt-1 font-display text-[24px] font-extrabold tracking-[-0.02em]">
            Exchange Accounts
          </h1>
          <p className="mt-0.5 text-[13px] text-muted">
            Connect and manage your exchange accounts. Sensitive fields are
            hidden by default.
          </p>
        </div>
        <div className="flex flex-col items-end gap-2.5 max-[700px]:w-full max-[700px]:items-start">
          {canConnect ? (
            <Link className={CONNECT_BTN} to="/dashboard/exchanges/connect">
              <Plus size={15} />
              Connect exchange
            </Link>
          ) : (
            <span
              className={CONNECT_BTN_LOCKED}
              aria-disabled="true"
              title={PENDING_HINT}
            >
              <Lock size={15} />
              Connect exchange
            </span>
          )}
          <div className="flex flex-wrap gap-1.5">
            {FILTER_ORDER.map((key) => {
              const label = key === 'all' ? 'All' : EXCHANGE_META[key].label
              const active = filter === key
              return (
                <button
                  key={key}
                  type="button"
                  className={`flex h-9 items-center gap-[7px] rounded-pill border pr-2.5 text-[12px] transition-[border-color,background,color] duration-150 max-[640px]:h-10 ${
                    key === 'all' ? 'pl-3' : 'pl-1.5'
                  } ${
                    active
                      ? 'border-accent-line bg-accent-soft font-bold text-accent'
                      : 'border-border bg-surface font-semibold text-muted hover:border-accent-line hover:text-text'
                  }`}
                  onClick={() => setFilter(key)}
                  aria-pressed={active}
                >
                  {key !== 'all' && <ExchangeLogo kind={key} size={20} />}
                  {label}
                  <span
                    className={`inline-flex h-[18px] min-w-[20px] items-center justify-center rounded-pill px-[5px] font-mono text-[10px] font-bold ${
                      active
                        ? 'bg-accent text-on-accent'
                        : 'bg-surface2 text-muted'
                    }`}
                  >
                    {counts[key]}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {actionError && (
        <p
          className="mb-3.5 rounded-field border border-[rgba(255,90,90,0.3)] bg-[rgba(255,90,90,0.08)] px-3 py-[9px] text-[12.5px] text-red"
          role="alert"
        >
          {actionError}
        </p>
      )}

      {/* Keyed CSS fadeup, not AOS: this region is swapped in place after a
          connect/disconnect reload, and AOS (once: true) never reveals nodes
          mounted after init — they'd stay stuck at opacity 0. */}
      <div
        key={`${filter}-${
          filtered.map((a) => `${exchangeOf(a)}:${a.id}:${a.name}`).join('.') || 'empty'
        }`}
        className="animate-[fadeup_0.35s_ease-out]"
      >
      {filtered.length === 0 ? (
        <div className="rounded-card border-2 border-dashed border-accent-line bg-[linear-gradient(160deg,var(--accentSoft),var(--surface))] px-6 py-12 text-center">
          <div className="mx-auto mb-[18px] flex h-[76px] w-[76px] animate-[float_3s_ease-in-out_infinite] items-center justify-center rounded-[20px] border border-accent-line bg-accent-soft text-accent">
            <Building2 size={36} />
          </div>
          <h3 className="font-display text-[19px] font-extrabold">
            No accounts to show
          </h3>
          <p className="mx-auto mb-5 mt-2 max-w-[420px] text-[13px] leading-[1.6] text-muted">
            {canConnect
              ? 'Connect an exchange to start tracking trades, viewing real-time PNL, and unlocking analytics.'
              : 'Your account is waiting for approval. Connecting an exchange unlocks as soon as an admin approves you — we will email you the moment it happens.'}
          </p>
          {canConnect ? (
            <Link
              className={`${CONNECT_BTN} mx-auto`}
              to="/dashboard/exchanges/connect"
            >
              <Plus size={15} />
              Connect an exchange
            </Link>
          ) : (
            <span
              className={`${CONNECT_BTN_LOCKED} mx-auto`}
              aria-disabled="true"
              title={PENDING_HINT}
            >
              <Lock size={15} />
              Connect an exchange
            </span>
          )}
          <div className="mt-7 flex flex-wrap justify-center gap-x-[22px] gap-y-3">
            {EMPTY_FEATURES.map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex items-center gap-2 text-[12px] text-muted"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-[9px] border border-accent-line bg-accent-soft text-accent">
                  <Icon size={14} />
                </span>
                {label}
              </div>
            ))}
          </div>
        </div>
      ) : (
        // Fills as many ~420px columns as fit: three on a wide screen, one on a phone.
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,420px),1fr))] gap-3.5">
          {filtered.map((account) => (
            <ExchangeAccountCard
              key={`${exchangeOf(account)}:${account.id}`}
              account={account}
              exchange={exchangeOf(account)}
              onRename={(a) => {
                setActionError(null)
                setRenameTarget(a)
              }}
              onDisconnect={(a) => setDisconnectTarget(a)}
              onBalanceRefreshed={(fresh) =>
                setRefreshed((prev) => ({
                  ...prev,
                  [`${exchangeOf(fresh)}:${fresh.id}`]: fresh,
                }))
              }
              serverIp={serverIp}
            />
          ))}
        </div>
      )}
      </div>

      <RenameAccountModal
        account={renameTarget}
        onClose={() => setRenameTarget(null)}
        onRenamed={() => {
          // A row patched by an earlier balance refresh would keep showing
          // the OLD name over the reloaded list (2026-12-19): drop the
          // patches, the reload brings every row back fresh.
          setRefreshed({})
          reload()
        }}
      />

      <ConfirmModal
        open={disconnectTarget !== null}
        title={`Disconnect ${disconnectTarget?.name ?? 'account'}?`}
        message="Bots will stop trading on this account. You can reconnect it at any time with new API keys."
        confirmLabel={disconnecting ? 'Disconnecting…' : 'Yes, disconnect'}
        cancelLabel="No"
        danger
        confirmDisabled={disconnecting}
        onConfirm={handleDisconnect}
        onCancel={() => setDisconnectTarget(null)}
      />
    </DashboardLayout>
  )
}
