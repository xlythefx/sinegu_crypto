import { Clock, Cpu, HardDrive, MemoryStick } from 'lucide-react'
import type { ServiceResources } from '../../../types/adminServices'

const TILE = 'flex min-w-0 flex-col gap-2 rounded-card border border-border bg-surface p-card max-[480px]:p-3'

/** Under 60% is calm, under 85% worth a look, above that a problem. */
function tone(pct: number): string {
  return pct < 60 ? 'bg-green' : pct < 85 ? 'bg-accent' : 'bg-red'
}

function Meter({
  icon: Icon,
  label,
  value,
  pct,
  note,
  title,
}: {
  icon: typeof Cpu
  label: string
  value: string
  pct: number | null
  note: string
  title?: string
}) {
  return (
    <div className={TILE} title={title}>
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">
        <Icon size={14} aria-hidden="true" />
        {label}
      </div>
      <div className="font-display text-[22px] font-extrabold leading-none text-text">{value}</div>
      {pct !== null && (
        <div
          className="h-1.5 overflow-hidden rounded-full bg-surface2"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-label={label}
        >
          <div className={`h-full rounded-full ${tone(pct)}`} style={{ width: `${Math.max(2, pct)}%` }} />
        </div>
      )}
      <p className="text-[12px] leading-[1.45] text-muted">{note}</p>
    </div>
  )
}

/**
 * The server's own figures, read on the server: CPU as the 5-minute load
 * average over its cores (a one-second glance swings with every scheduled
 * job), memory, disk, and how long since the last reboot.
 */
export default function ResourceMeters({ resources }: { resources: ServiceResources }) {
  const { load, memory, disk, uptime_seconds: up } = resources
  const days = up !== null ? Math.floor(up / 86400) : null

  return (
    <div className="grid grid-cols-4 gap-stack max-[980px]:grid-cols-2 max-[480px]:gap-2.5">
      <Meter
        icon={Cpu}
        label="CPU load"
        value={load?.pct !== null && load?.pct !== undefined ? `${load.pct}%` : '—'}
        pct={load?.pct ?? null}
        note={load ? `5-minute average${load.cores ? `, ${load.cores} cores` : ''}` : 'Not readable'}
        title={load ? `Load average: 1 min ${load.one.toFixed(2)} · 5 min ${load.five.toFixed(2)} · 15 min ${load.fifteen.toFixed(2)}` : undefined}
      />
      <Meter
        icon={MemoryStick}
        label="Memory"
        value={memory ? `${memory.used_pct}%` : '—'}
        pct={memory?.used_pct ?? null}
        note={memory ? `${memory.available_gb} GB free of ${memory.total_gb} GB` : 'Not readable'}
      />
      <Meter
        icon={HardDrive}
        label="Disk"
        value={disk ? `${disk.used_pct}%` : '—'}
        pct={disk?.used_pct ?? null}
        note={disk ? `${disk.free_gb} GB free of ${disk.total_gb} GB` : 'Not readable'}
      />
      <Meter
        icon={Clock}
        label="Up for"
        value={days !== null ? `${days} day${days === 1 ? '' : 's'}` : '—'}
        pct={null}
        note="Since the server last restarted"
      />
    </div>
  )
}
