import { DollarSign } from 'lucide-react'
import { fmtMoney } from '../../lib/format'
import type { CommissionRow } from '../../types/dashboard'

interface CommissionsCardProps {
  total: number
  rows: CommissionRow[]
  /**
   * True when `total` is the running estimate; false when this account is not
   * billed or the figure could not be worked out (`note` says which).
   * Undefined on an older API, which only ever sent $0.00.
   */
  estimate?: boolean
  /** The API's one sentence under the figure. */
  note?: string
  /** The coin filter is on: say this figure is not narrowed by it. */
  wholeAccount?: boolean
}

/**
 * "Fee this month so far": what the month's invoice would be if the month
 * ended now, with a line per exchange we bill on.
 *
 * It used to be "Est. Commissions" over a sum of invoices FOR the running
 * month — which do not exist until the month has ended — so every customer
 * read $0.00, whatever they had made (2026-12-19). The figure is the API's;
 * nothing is worked out here.
 */
export default function CommissionsCard({
  total,
  rows,
  estimate,
  note,
  wholeAccount = false,
}: CommissionsCardProps) {
  const notBilled = estimate === false
  return (
    <section
      className="rounded-card p-card border border-border bg-surface flex-1"
      data-aos="fade-up"
      data-aos-delay="250"
    >
      <div className="flex items-center gap-2.5 mb-3.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border border-accent-line bg-accent-soft text-accent">
          <DollarSign size={16} />
        </span>
        <div className="font-display text-[15px] font-extrabold">
          Fee this month so far
        </div>
        {wholeAccount && (
          <span
            className="ml-auto rounded-pill border border-hair bg-surface2 px-2 py-[2px] font-mono text-[10px] font-bold text-muted"
            title="The coin filter narrows trades. This figure belongs to the whole account."
          >
            Whole account
          </span>
        )}
      </div>
      <div className={`font-mono text-[28px] font-extrabold ${notBilled ? 'text-faint' : 'text-accent'}`}>
        {notBilled ? '—' : fmtMoney(total)}
      </div>
      <div className="text-[11px] leading-[1.5] text-muted mt-2 mb-3">
        {note ?? 'This month · 20% of profit only'}
        {estimate === true && ' An estimate: the invoice is made on the 1st.'}
      </div>
      {!notBilled && (
        <div className="flex flex-col gap-2">
          {rows.map((r) => (
            <div className="flex justify-between text-[12px]" key={r.exchange}>
              <span className="text-muted font-semibold">{r.exchange}</span>
              <span className="font-mono font-bold">{fmtMoney(r.amount)}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
