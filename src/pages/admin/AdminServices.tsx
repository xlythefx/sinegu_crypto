import { useRef } from 'react'
import { Navigate } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import AdminLayout from '../../components/admin/AdminLayout'
import DataState from '../../components/dashboard/DataState'
import ResourceMeters from '../../components/admin/services/ResourceMeters'
import ServiceGroupCard from '../../components/admin/services/ServiceGroupCard'
import { useApiData } from '../../hooks/useApiData'
import { usePoll } from '../../hooks/usePoll'
import { fmtAgo } from '../../lib/format'
import { ApiError } from '../../services/api'
import { getAdminServices } from '../../services/adminServices'
import type { AdminServicesData } from '../../types/adminServices'

const TITLE = 'Services'
const SUBTITLE =
  'Is everything on the server running? Pixel Alpha, Pixel Pay and the server they share, each checked on the server itself.'

/** Re-read while the tab is open: a page about "is it up" must not go stale. */
const POLL_MS = 30_000

const BANNER: Record<AdminServicesData['summary']['status'], string> = {
  ok: 'border-green/40',
  warning: 'border-accent/50',
  problem: 'border-red/50',
}

function headline(s: AdminServicesData['summary']): string {
  if (s.problems > 0) {
    return `${s.problems} problem${s.problems === 1 ? '' : 's'}${s.warnings ? `, ${s.warnings} to watch` : ''}`
  }
  if (s.warnings > 0) return `Everything is running · ${s.warnings} thing${s.warnings === 1 ? '' : 's'} to watch`
  return 'Everything is running'
}

/**
 * Admin → Services (2026-12-09, the user: "a services dashboard"). Replaces
 * the old System Resources page, which showed sample figures. Read-only;
 * full admins only (not in the collaborator allowlist). The engine's restart
 * button stays on Bot Engine.
 */
export default function AdminServices() {
  const fresh = useRef(false)
  const { data, loading, error, reload } = useApiData(() => {
    const f = fresh.current
    fresh.current = false
    return getAdminServices(f)
  })
  usePoll(reload, POLL_MS)

  if (error instanceof ApiError && error.status === 401) {
    return <Navigate to="/auth" replace />
  }

  if (!data) {
    return (
      <AdminLayout title={TITLE} subtitle={SUBTITLE}>
        <DataState loading={loading} error={error} onRetry={reload} label="the services" />
      </AdminLayout>
    )
  }

  const groups = Object.fromEntries(data.groups.map((g) => [g.key, g]))
  const refresh = () => {
    fresh.current = true
    reload()
  }

  return (
    <AdminLayout title={TITLE} subtitle={SUBTITLE}>
      <div className="flex flex-col gap-stack">
        <section
          className={`flex flex-wrap items-center gap-3 rounded-card border bg-surface p-card max-[480px]:p-3.5 ${BANNER[data.summary.status]}`}
          aria-live="polite"
        >
          <div className="min-w-0 flex-1 basis-[260px]">
            <h2 className="font-display text-[18px] font-extrabold text-text">{headline(data.summary)}</h2>
            <p className="mt-1 text-[12.5px] leading-[1.5] text-muted">
              Checked {fmtAgo(data.checked_at)} · refreshes every 30 seconds while this page is open.
              {!data.on_server && ' This is not the live server, so the server checks show as not checked.'}
            </p>
          </div>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="inline-flex min-h-9 flex-none cursor-pointer items-center gap-1.5 rounded-[9px] border border-border bg-surface2 px-3 text-[12px] font-semibold text-muted transition-[border-color,color] duration-150 disabled:opacity-50 enabled:hover:border-accent enabled:hover:text-text"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : undefined} aria-hidden="true" />
            Refresh
          </button>
          {error != null && (
            <p className="basis-full text-[12px] text-red">The last refresh failed; showing the previous reading.</p>
          )}
        </section>

        {data.resources && <ResourceMeters resources={data.resources} />}

        <div className="grid min-w-0 items-start gap-stack lg:grid-cols-2">
          {groups.pixel_alpha && <ServiceGroupCard group={groups.pixel_alpha} />}
          <div className="flex min-w-0 flex-col gap-stack">
            {groups.pixel_pay && <ServiceGroupCard group={groups.pixel_pay} />}
            {groups.server && <ServiceGroupCard group={groups.server} />}
          </div>
        </div>
      </div>
    </AdminLayout>
  )
}
