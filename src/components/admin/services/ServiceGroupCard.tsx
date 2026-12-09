import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Pill, type PillTone } from '../../ui/Pill'
import { fmtDateTimeUtc } from '../../../lib/format'
import type { ServiceGroup, ServiceItem, ServiceState } from '../../../types/adminServices'

const CARD = 'flex min-w-0 flex-col gap-3 rounded-card border border-border bg-surface p-card max-[480px]:p-3.5'

const DOT: Record<ServiceState, string> = {
  ok: 'bg-green',
  warning: 'bg-accent',
  problem: 'bg-red',
  unknown: 'bg-muted',
}

/** Only states that ask for attention get a tag; grey (no verdict) speaks through its sentence. */
const PILL: Partial<Record<ServiceState, { tone: PillTone; label: string }>> = {
  warning: { tone: 'accent', label: 'Watch' },
  problem: { tone: 'red', label: 'Problem' },
}

const SR: Record<ServiceState, string> = {
  ok: 'working',
  warning: 'needs watching',
  problem: 'problem',
  unknown: 'not checked',
}

const CHIP = 'rounded-[6px] border border-border bg-surface2 px-1.5 py-px font-mono text-[10.5px] text-muted'

function ServiceRow({ item }: { item: ServiceItem }) {
  const pill = PILL[item.state]

  return (
    <li className="flex items-start gap-3 px-3.5 py-3 max-[480px]:px-3">
      <span className={`mt-[6px] h-2 w-2 flex-none rounded-full ${DOT[item.state]}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[13px] font-bold text-text">{item.name}</span>
          {pill && (
            <Pill tone={pill.tone} size="xs">
              {pill.label}
            </Pill>
          )}
          <span className="sr-only">{SR[item.state]}</span>
        </div>
        <p className="mt-0.5 break-words text-[12.5px] leading-[1.5] text-muted">{item.detail}</p>

        {(item.since || (item.crash_restarts ?? 0) > 0) && (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {item.since && (
              <span className={CHIP} title="When it last started (UTC)">
                since {fmtDateTimeUtc(item.since)} UTC
              </span>
            )}
            {item.restarted_by && <span className={CHIP}>restarted by {item.restarted_by}</span>}
            {(item.crash_restarts ?? 0) > 0 && (
              <span className={`${CHIP} border-red/40 text-red`} title="Times it crashed and systemd started it again">
                crashed {item.crash_restarts}×
              </span>
            )}
          </div>
        )}

        {item.lines.length > 0 && (
          <ul className="mt-2 flex flex-col gap-1">
            {item.lines.map((line, i) => (
              <li
                key={i}
                className="break-words rounded-[8px] bg-surface2 px-2.5 py-1.5 text-[12px] leading-[1.5] text-muted [overflow-wrap:anywhere]"
              >
                {line}
              </li>
            ))}
          </ul>
        )}
      </div>
      {item.href && (
        <Link
          to={item.href}
          className="inline-flex min-h-8 flex-none items-center gap-1 rounded-[8px] px-2 text-[12px] font-semibold text-muted transition-colors duration-150 hover:text-accent"
          aria-label={`Open ${item.name}`}
        >
          Open
          <ArrowRight size={13} aria-hidden="true" />
        </Link>
      )}
    </li>
  )
}

/** One product's services (or the shared server's), one row each. */
export default function ServiceGroupCard({ group }: { group: ServiceGroup }) {
  const problems = group.items.filter((i) => i.state === 'problem').length
  const warnings = group.items.filter((i) => i.state === 'warning').length

  return (
    <section className={CARD} data-aos="fade-up" aria-labelledby={`services-${group.key}`}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id={`services-${group.key}`} className="font-display text-[16px] font-extrabold text-text">
          {group.name}
        </h2>
        <span className={`text-[12px] font-semibold ${problems ? 'text-red' : warnings ? 'text-accent' : 'text-green'}`}>
          {problems
            ? `${problems} problem${problems === 1 ? '' : 's'}`
            : warnings
              ? `${warnings} to watch`
              : 'All running'}
        </span>
      </header>
      {group.note && <p className="-mt-1 text-[12px] leading-[1.5] text-faint">{group.note}</p>}
      <ul className="flex flex-col divide-y divide-border rounded-[10px] border border-border">
        {group.items.map((item) => (
          <ServiceRow key={item.key} item={item} />
        ))}
      </ul>
    </section>
  )
}
