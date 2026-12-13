import { UsersRound } from 'lucide-react'
import { InsightCard } from '../../insights/parts'
import { SAME_BPS, TONE_TEXT, fmtMs, fmtNotional, fmtUsdShort, slipTone, slipVs, slipWords } from '../../../../lib/execution'
import type { ExecutionGroup, ExecutionRole } from '../../../../types/execution'

const LABEL: Record<ExecutionRole, string> = {
  master: 'Master',
  submaster: 'Sub-master',
  customer: 'Customers',
  staff: 'Other staff',
}

const CAPTION: Record<ExecutionRole, string> = {
  master: 'The house account, on the main signals',
  submaster: 'Trades its own signals',
  customer: 'Follow the master’s signals',
  staff: 'Staff accounts on the main signals',
}

/**
 * The master, the sub-master and the customers side by side (the user,
 * 2026-12-13: "can be measured master submaster and customers"): each
 * group's price against its alerts in % and dollars, our own part after the
 * alert arrived, how fast it filled, and for customers the gap to the master
 * on the same signals. A bar under each figure compares the groups at a
 * glance (longest = the costliest per trade). The sub-master trades its own
 * signals, so it has no master to compare with.
 */
export default function GroupsCard({ groups }: { groups: ExecutionGroup[] | undefined }) {
  const list = groups ?? []
  if (list.length === 0) return null
  const max = Math.max(1, ...list.map((g) => Math.abs(g.slip_signal_bps ?? g.slip_arrival_bps ?? 0)))
  const cols = list.length >= 4 ? 'grid-cols-4 max-[1300px]:grid-cols-2' : 'grid-cols-3 max-[1100px]:grid-cols-1'

  return (
    <InsightCard
      icon={UsersRound}
      title="Master, sub-master and customers"
      subtitle="Each group’s price against its own alerts, and how fast it filled"
    >
      <div className={`grid ${cols} gap-2.5 max-[560px]:grid-cols-1`}>
        {list.map((g) => {
          // QuantLab's alerts (the sub-master's) carry no price: then the
          // market when the alert arrived is the only yardstick there is.
          const noAlertPrice = g.slip_signal_bps === null
          const headline = noAlertPrice ? g.slip_arrival_bps : g.slip_signal_bps
          const headCost = noAlertPrice ? g.cost_arrival_usd : g.cost_signal_usd
          const yardstick = noAlertPrice ? 'the market on arrival' : 'the alert'
          const tone = slipTone(headline)
          return (
            <div key={g.role} className="flex min-w-0 flex-col rounded-row border border-border bg-surface2 px-4 py-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[13.5px] font-bold">{LABEL[g.role]}</span>
                {g.fills > 0 && (
                  <span className="font-mono text-[11px] text-muted">
                    {g.fills} fills{g.role === 'customer' || g.role === 'staff' ? ` · ${g.accounts} accounts` : ''}
                  </span>
                )}
              </div>
              <div className="text-[11.5px] text-muted">{CAPTION[g.role]}</div>

              {g.fills === 0 ? (
                <p className="mt-3 text-[12.5px] text-muted">No fills in this view.</p>
              ) : (
                <>
                  <div className={`mt-2.5 font-display text-[21px] font-extrabold leading-tight ${TONE_TEXT[tone]}`}>
                    {slipWords(headline)}
                  </div>
                  <div className="text-[12px] text-muted">
                    {headline === null ? 'its alerts carry no price' : `${Math.abs(headline) < SAME_BPS ? 'as' : 'than'} ${yardstick}`}
                    {headCost !== null && Math.abs(headCost) >= 0.005
                      ? ` · ${fmtUsdShort(headCost)} ${headCost > 0 ? 'lost' : 'saved'} on ${fmtNotional(g.notional_usd)}`
                      : ` · ${fmtNotional(g.notional_usd)} traded`}
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-pill bg-surface" aria-hidden="true">
                    {headline !== null && (
                      <div
                        className={`h-full rounded-pill ${tone === 'good' ? 'bg-green' : tone === 'bad' ? 'bg-red' : 'bg-muted'}`}
                        style={{ width: `${Math.min(100, Math.max(2, (Math.abs(headline) / max) * 100))}%`, opacity: 0.85 }}
                      />
                    )}
                  </div>

                  <dl className="mt-3 flex flex-col gap-1 text-[12px]">
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted">Typical fill</dt>
                      <dd className="font-mono font-semibold">{fmtMs(g.first_fill_ms)}</dd>
                    </div>
                    {!noAlertPrice && g.slip_arrival_bps !== null && (
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted">Our own part</dt>
                        <dd className={`font-mono font-semibold ${TONE_TEXT[slipTone(g.slip_arrival_bps)]}`}>
                          {slipWords(g.slip_arrival_bps)}
                        </dd>
                      </div>
                    )}
                    {g.role !== 'master' && g.role !== 'submaster' && (
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted">Vs the master</dt>
                        <dd className={`font-mono font-semibold ${TONE_TEXT[slipTone(g.gap_master_bps)]}`}>
                          {g.gap_master_bps === null ? 'no master on these signals' : slipWords(g.gap_master_bps)}
                        </dd>
                      </div>
                    )}
                  </dl>
                  {g.role === 'submaster' && (
                    <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                      {noAlertPrice
                        ? 'Its signals are its own and its alerts (QuantLab) carry no price, so it is measured against Binance’s price when each alert arrived (noted since 13 Dec 2026).'
                        : 'Its signals are its own, so there is no master to compare with: its yardstick is its own alert.'}
                    </p>
                  )}
                  {g.role === 'customer' && g.cost_gap_usd !== null && Math.abs(g.cost_gap_usd) >= 0.005 && (
                    <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                      {slipVs(g.gap_master_bps, 'the master')} on the same signals: {fmtUsdShort(g.cost_gap_usd)}{' '}
                      {g.cost_gap_usd > 0 ? 'more' : 'less'} than at the master’s price.
                    </p>
                  )}
                </>
              )}
            </div>
          )
        })}
      </div>
    </InsightCard>
  )
}
