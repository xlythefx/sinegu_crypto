import { useEffect } from 'react'
import { Coins, X } from 'lucide-react'
import ExchangeBadge from '../billing/ExchangeBadge'
import { CommissionStatusPill, MemberStatusPill } from './status'
import { fmtMediumDate, fmtMoney } from '../../lib/format'
import type { ReferralMember } from '../../types/referrals'

interface ReferralDetailsDialogProps {
  /** null = closed. */
  member: ReferralMember | null
  onClose: () => void
}

const SECTION_LABEL =
  'flex items-center gap-1.5 text-[11px] font-bold tracking-[0.05em] uppercase text-faint mb-2.5 [&_svg]:text-accent [&_svg]:flex-none'
const TH =
  'text-left text-[10.5px] uppercase tracking-[0.07em] text-faint font-semibold py-0 px-3 pb-2 border-b border-border whitespace-nowrap'
const TD = 'py-3 px-3 border-b border-hair text-[12.5px] text-text align-middle'

/**
 * Eye-action modal: what the REFERRER earns from one person, per exchange
 * (all figures server-computed). It shows nothing about that person's own
 * money — no P&L, no fee rates, no unpaid amounts; the API does not send
 * them to a referrer (owner decision, 2026-12-19).
 */
export default function ReferralDetailsDialog({
  member,
  onClose,
}: ReferralDetailsDialogProps) {
  useEffect(() => {
    if (!member) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [member, onClose])

  if (!member) return null

  return (
    <div
      className="fixed inset-0 z-[120] grid place-items-center p-5 bg-[var(--bgScrim)] backdrop-blur-[4px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Your commission from ${member.name}`}
    >
      <div
        className="relative w-full max-w-[560px] max-h-[85vh] overflow-y-auto bg-surface border border-border rounded-[18px] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.35)]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="absolute top-4 right-4 w-8 h-8 grid place-items-center rounded-btn bg-transparent text-faint cursor-pointer hover:bg-surface2 hover:text-text"
          onClick={onClose}
          aria-label="Close"
        >
          <X size={18} />
        </button>

        <h3 className="text-[17px] font-bold pr-10 mb-2">
          Your commission from {member.name}
        </h3>
        <div className="flex items-center gap-2.5 flex-wrap mb-5">
          <MemberStatusPill status={member.status} />
          {member.referredAt && (
            <span className="text-[12px] text-faint">
              Joined {fmtMediumDate(member.referredAt)}
            </span>
          )}
        </div>

        <p className={SECTION_LABEL}>
          <Coins size={13} />
          By exchange
        </p>

        {member.commission.length > 0 ? (
          <div className="overflow-x-auto rounded-row border border-hair">
            <table className="w-full border-collapse min-w-[440px]">
              <thead>
                <tr>
                  <th className={`${TH} pt-3`}>Exchange</th>
                  <th className={`${TH} pt-3 text-right`}>Earned</th>
                  <th className={`${TH} pt-3 text-right`}>Released</th>
                  <th className={`${TH} pt-3 text-right`}>To release</th>
                  <th className={`${TH} pt-3`}>Status</th>
                </tr>
              </thead>
              <tbody>
                {member.commission.map((c) => (
                  <tr key={c.exchange}>
                    <td className={TD}>
                      <ExchangeBadge exchange={c.exchange} />
                    </td>
                    <td className={`${TD} text-right font-mono font-semibold text-accent`}>
                      {fmtMoney(c.paidCommission)}
                    </td>
                    <td className={`${TD} text-right font-mono`}>
                      {fmtMoney(c.releasedCommission)}
                    </td>
                    <td className={`${TD} text-right font-mono text-muted`}>
                      {fmtMoney(c.unreleasedCommission)}
                    </td>
                    <td className={TD}>
                      <CommissionStatusPill commission={c} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-row border border-hair bg-surface2 p-4 text-[13px] text-muted leading-relaxed">
            No commission from {member.name} yet. It appears here once they pay
            their first monthly fee.
          </p>
        )}
      </div>
    </div>
  )
}
