import { Users } from 'lucide-react'
import { InsightCard, EmptyNote } from '../../insights/parts'
import {
  SAME_BPS,
  TONE_TEXT,
  fmtMs,
  fmtUsdShort,
  slipTone,
  slipVs,
} from '../../../../lib/execution'
import type { ExecutionAccount, ExecutionRole } from '../../../../types/execution'

const ROLE: Record<ExecutionRole, string> = {
  master: 'Master',
  customer: 'Customer',
  submaster: 'Sub-master',
  staff: 'Staff',
}

/** "1st", "about 4th" — a typical place in line (a median may fall between two). */
function placeLabel(place: number): string {
  const n = Math.max(1, Math.round(place))
  const word = `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`
  return Number.isInteger(place) ? word : `about ${word}`
}

/**
 * Each account against the master on the same signals: the master is the
 * yardstick on top; every other account gets a bar from the middle line,
 * right = paid more than the master (red), left = paid less (green). Worst
 * gap first.
 */
export default function AccountsCard({ accounts }: { accounts: ExecutionAccount[] | undefined }) {
  const list = accounts ?? []
  const master = list.find((a) => a.role === 'master')
  // The sub-master trades its own signals: no master to compare with, so it
  // gets its own box under the master's instead of a bar from the middle.
  const own = list.filter((a) => a.role === 'submaster')
  const others = list
    .filter((a) => a.role !== 'master' && a.role !== 'submaster')
    .sort((a, b) => (b.gap_master_bps ?? -Infinity) - (a.gap_master_bps ?? -Infinity))
  const maxGap = Math.max(SAME_BPS * 2, ...others.map((a) => Math.abs(a.gap_master_bps ?? 0)))

  return (
    <InsightCard icon={Users} title="Each account against the master" subtitle="On the same signals: who paid more than the master, and how much">
      {list.length === 0 ? (
        <EmptyNote>No fills in this view.</EmptyNote>
      ) : (
        <div className="flex flex-col">
          {master && (
            <div className="mb-2 rounded-row border border-accent-line bg-accent-soft px-3.5 py-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="text-[13px] font-semibold">
                  {master.name} <span className="font-normal text-muted">· the yardstick</span>
                </span>
                <span className={`font-mono text-[12.5px] font-bold ${TONE_TEXT[slipTone(master.slip_signal_bps)]}`}>
                  {slipVs(master.slip_signal_bps, 'the alert')}
                </span>
              </div>
              <div className="mt-0.5 text-[11.5px] text-muted">
                {master.fills} fills · typically {placeLabel(master.place)} in line · filled in {fmtMs(master.first_fill_ms)}
              </div>
            </div>
          )}

          {own.map((a) => (
            <div key={a.uni_id} className="mb-2 rounded-row border border-border bg-surface2 px-3.5 py-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="min-w-0 truncate text-[13px] font-semibold">
                  {a.name} <span className="font-normal text-muted">· {ROLE[a.role]}, its own signals</span>
                </span>
                {a.slip_signal_bps !== null ? (
                  <span className={`font-mono text-[12.5px] font-bold ${TONE_TEXT[slipTone(a.slip_signal_bps)]}`}>
                    {slipVs(a.slip_signal_bps, 'its alert')}
                  </span>
                ) : (
                  // QuantLab's alerts carry no price: the market on arrival is the yardstick.
                  <span className={`font-mono text-[12.5px] font-bold ${TONE_TEXT[slipTone(a.slip_arrival_bps)]}`}>
                    {a.slip_arrival_bps !== null ? slipVs(a.slip_arrival_bps, 'the market on arrival') : 'its alerts carry no price'}
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-[11.5px] text-muted">
                {a.fills} fills · filled in {fmtMs(a.first_fill_ms)} · no master to compare with
              </div>
            </div>
          ))}

          {others.length > 0 && (
            <div className="mb-1 flex justify-between px-0.5 font-mono text-[10.5px] text-muted" data-axis="">
              <span>← paid less than the master</span>
              <span>paid more →</span>
            </div>
          )}

          {others.map((a) => {
            const gap = a.gap_master_bps
            const share = gap === null ? 0 : Math.max(1.5, (Math.abs(gap) / maxGap) * 50)
            const tone = slipTone(gap)
            return (
              <div key={a.uni_id} className="border-t border-hair py-2.5 first:border-t-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span className="min-w-0 truncate text-[13px] font-semibold">
                    {a.name}
                    {a.role !== 'customer' && <span className="font-normal text-muted"> · {ROLE[a.role]}</span>}
                  </span>
                  <span className={`font-mono text-[12.5px] font-bold ${TONE_TEXT[tone]}`}>
                    {gap === null ? 'no master on these signals' : slipVs(gap, 'the master')}
                    {a.cost_gap_usd !== null && Math.abs(a.cost_gap_usd) >= 0.005 && (
                      <span className="font-normal text-muted">
                        {' '}
                        · {fmtUsdShort(a.cost_gap_usd)} {a.cost_gap_usd > 0 ? 'more' : 'less'}
                      </span>
                    )}
                  </span>
                </div>
                <div className="relative mt-1.5 h-2.5 rounded-pill bg-surface2">
                  <div className="absolute -top-0.5 left-1/2 h-3.5 border-l border-dashed border-border" />
                  {gap !== null && (
                    <div
                      className={`absolute top-0 h-full rounded-pill ${tone === 'good' ? 'bg-green' : tone === 'bad' ? 'bg-red' : 'bg-muted'}`}
                      style={{
                        left: gap >= 0 ? '50%' : `${50 - share}%`,
                        width: `${share}%`,
                        opacity: 0.85,
                      }}
                    />
                  )}
                </div>
                <div className="mt-1 text-[11.5px] text-muted">
                  {a.fills} fills · typically {placeLabel(a.place)} in line · filled in {fmtMs(a.first_fill_ms)} ·{' '}
                  {slipVs(a.slip_signal_bps, 'the alert')}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </InsightCard>
  )
}
