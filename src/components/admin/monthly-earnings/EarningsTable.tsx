import { Link } from 'react-router-dom'
import { CalendarRange } from 'lucide-react'
import { EmptyNote, InsightCard } from '../insights/parts'
import PnlBreakdown from '../../ui/PnlBreakdown'
import { venueLabel } from '../../exchanges/meta'
import { useFeeBasis } from '../../../context/FeeBasisContext'
import { fmtMoney, fmtSignedMoney, fmtSignedPct } from '../../../lib/format'
import {
  ROLE_LABEL,
  cellOnBasis,
  moneyOnBasis,
  monthLabel,
  pctWorking,
} from '../../../lib/monthlyEarnings'
import type { EarningsCell, EarningsMoney, EarningsRow } from '../../../types/monthlyEarnings'

const TH_BASE = 'py-2.5 px-3 text-[10.5px] font-bold uppercase tracking-[0.3px] text-faint whitespace-nowrap'
const TH = `${TH_BASE} text-right`
const TD = 'py-2.5 px-3 align-top text-right font-mono whitespace-nowrap'
// The name column stays in view while the months scroll sideways.
const STICKY = 'sticky left-0 z-[1] bg-surface text-left'
const tone = (n: number | null) => (n === null || Math.abs(n) < 0.005 ? 'text-muted' : n > 0 ? 'text-green' : 'text-red')

const ROLE_PILL: Record<EarningsRow['role'], string> = {
  master: 'border-accent-line bg-accent-soft text-accent',
  submaster: 'border-[color-mix(in_srgb,#a78bfa_45%,transparent)] bg-[color-mix(in_srgb,#a78bfa_12%,transparent)] text-[#a78bfa]',
  customer: 'border-border bg-surface2 text-muted',
}

function Cell({ cell, heading }: { cell: EarningsCell | undefined; heading: string }) {
  const { basis } = useFeeBasis()
  if (!cell) {
    return <td className={`${TD} text-faint`}>—</td>
  }
  const v = cellOnBasis(cell, basis)
  return (
    <td className={TD}>
      <PnlBreakdown hoverOnly gross={cell.pnl_gross} net={cell.pnl} heading={heading}>
        <span className={`text-[13px] font-bold ${tone(v.pnl)}`}>{fmtSignedMoney(v.pnl)}</span>
      </PnlBreakdown>
      <div
        className={`mt-0.5 text-[11.5px] font-semibold ${tone(v.pct)}`}
        title={pctWorking(cell, basis) ?? 'No balance on record for this month'}
      >
        {v.pct === null ? '—' : fmtSignedPct(v.pct, 2)}
      </div>
      <div className="mt-0.5 text-[10px] text-faint">
        {cell.avg_balance === null ? 'no balance on record' : `avg ${fmtMoney(cell.avg_balance, 0)}`}
      </div>
      <div className="text-[10px] text-faint">
        {cell.trades} trade{cell.trades === 1 ? '' : 's'}
      </div>
    </td>
  )
}

function MoneyCell({ money }: { money: EarningsMoney | undefined }) {
  const { basis } = useFeeBasis()
  if (!money || money.trades === 0) return <td className={`${TD} text-faint`}>—</td>
  const pnl = moneyOnBasis(money, basis)
  return (
    <td className={TD}>
      <span className={`text-[13px] font-extrabold ${tone(pnl)}`}>{fmtSignedMoney(pnl)}</span>
      <div className="mt-0.5 text-[10px] text-faint">{money.trades} trades</div>
    </td>
  )
}

/**
 * The months × users table: one row per owner, the newest month first after
 * the total, each cell the month's $ (on the "Profit shown" basis, the other
 * in the hover) over its % = $ ÷ the month's average balance, shown under it
 * (the division itself on hover), so every % can be checked by hand.
 */
export default function EarningsTable({
  rows,
  months,
  customersTotal,
  showCustomersTotal,
}: {
  rows: EarningsRow[]
  months: string[]
  customersTotal: { months: Record<string, EarningsMoney>; total: EarningsMoney }
  showCustomersTotal: boolean
}) {
  const { label } = useFeeBasis()
  const newestFirst = [...months].reverse()

  return (
    <InsightCard
      icon={CalendarRange}
      title="Earnings by month"
      subtitle={`Profit ${label}, and its % of the month's average balance · newest month first`}
    >
      {rows.length === 0 ? (
        <EmptyNote>No closed trades in this view.</EmptyNote>
      ) : (
        <div className="-mx-card overflow-x-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-border">
                <th className={`${TH_BASE} ${STICKY} min-w-[190px] pl-card`}>User</th>
                <th className={`${TH} text-text`}>Total</th>
                {newestFirst.map((m) => (
                  <th key={m} className={TH}>
                    {monthLabel(m)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.uni_id} className="border-b border-hair last:border-0">
                  <td className={`${STICKY} py-2.5 pl-card pr-3 align-top`}>
                    <Link
                      to={`/admin/users/${encodeURIComponent(r.uni_id)}?tab=analytics`}
                      className="font-bold text-text hover:text-accent"
                    >
                      {r.name}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className={`rounded-pill border px-1.5 py-px text-[10px] font-bold ${ROLE_PILL[r.role]}`}>
                        {ROLE_LABEL[r.role]}
                      </span>
                      <span className="text-[10.5px] text-faint">{venueLabel(r.exchanges)}</span>
                      {!r.connected && <span className="text-[10.5px] text-faint">· disconnected</span>}
                    </div>
                  </td>
                  <Cell cell={r.total} heading={`${r.name} · since the start`} />
                  {newestFirst.map((m) => (
                    <Cell key={m} cell={r.months[m]} heading={`${r.name} · ${monthLabel(m)}`} />
                  ))}
                </tr>
              ))}
              {showCustomersTotal && (
                <tr className="border-t border-border bg-surface2">
                  <td className={`${STICKY} bg-surface2 py-2.5 pl-card pr-3 font-bold`}>
                    Customers, all together
                    <div className="mt-0.5 text-[10.5px] font-normal text-faint">dollars only</div>
                  </td>
                  <MoneyCell money={customersTotal.total} />
                  {newestFirst.map((m) => (
                    <MoneyCell key={m} money={customersTotal.months[m]} />
                  ))}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </InsightCard>
  )
}
