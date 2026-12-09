/** Admin → Services (GET /admin/services, ServiceBoard in the API). */

export type ServiceState = 'ok' | 'warning' | 'problem' | 'unknown'

export interface ServiceItem {
  key: string
  name: string
  state: ServiceState
  /** One plain sentence: what it is doing right now. */
  detail: string
  /** When the systemd unit last started (UTC ISO); null for checks that are not a unit. */
  since: string | null
  /** 'the automatic update' when an update restarted it, else null. */
  restarted_by: string | null
  /** How often systemd had to restart it after a crash (0 = never). */
  crash_restarts: number | null
  /** Where to look closer, inside the admin portal. */
  href: string | null
  /** Extra lines: the latest error, the top messages, a pending restart. */
  lines: string[]
}

export interface ServiceGroup {
  key: 'pixel_alpha' | 'pixel_pay' | 'server'
  name: string
  note: string | null
  items: ServiceItem[]
}

export interface ServiceResources {
  load: { one: number; five: number; fifteen: number; cores: number | null; pct: number | null } | null
  memory: { total_gb: number; available_gb: number; used_pct: number } | null
  disk: { total_gb: number; free_gb: number; used_pct: number } | null
  uptime_seconds: number | null
}

export interface AdminServicesData {
  checked_at: string
  /** False on a dev machine: the box checks (systemd, logs, certificates) only run on the server. */
  on_server: boolean
  summary: { status: 'ok' | 'warning' | 'problem'; problems: number; warnings: number }
  groups: ServiceGroup[]
  resources: ServiceResources | null
}
