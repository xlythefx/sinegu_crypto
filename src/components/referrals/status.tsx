import type {
  MemberCommission,
  MemberStatus,
  PaymentReleaseStatus,
  PayoutStatus,
} from '../../types/referrals'
import { Pill, type PillTone as Tone } from '../ui/Pill'

/**
 * Status pills for the referrals feature. All labels come from server-derived
 * statuses — nothing here computes money or state, it only renders it.
 * The pill itself lives in `components/ui/Pill.tsx`.
 */

/** Plain em-dash used where a pill would be noise (no status at all). */
function Dash() {
  return <span className="text-faint">—</span>
}

const MEMBER_STATUS: Record<MemberStatus, { label: string; tone: Tone }> = {
  active: { label: 'Active', tone: 'green' },
  new: { label: 'New account', tone: 'muted' },
  inactive: { label: 'Not active', tone: 'muted' },
}

export function MemberStatusPill({ status }: { status: MemberStatus }) {
  const s = MEMBER_STATUS[status] ?? MEMBER_STATUS.new
  return <Pill tone={s.tone}>{s.label}</Pill>
}

const RELEASE_STATUS: Record<
  PaymentReleaseStatus,
  { label: string; tone: Tone }
> = {
  n_a: { label: 'N/A', tone: 'muted' },
  paid: { label: 'Paid', tone: 'green' },
  partial: { label: 'Partially released', tone: 'accent' },
  pending: { label: 'Pending', tone: 'accent' },
}

export function ReleaseStatusPill({
  status,
}: {
  status: PaymentReleaseStatus
}) {
  const s = RELEASE_STATUS[status] ?? RELEASE_STATUS.n_a
  return <Pill tone={s.tone}>{s.label}</Pill>
}

const PAYOUT_STATUS: Record<PayoutStatus, { label: string; tone: Tone }> = {
  paid: { label: 'Paid', tone: 'green' },
  pending: { label: 'Pending', tone: 'accent' },
  rejected: { label: 'Rejected', tone: 'red' },
}

export function PayoutStatusPill({ status }: { status: PayoutStatus }) {
  const s = PAYOUT_STATUS[status] ?? PAYOUT_STATUS.pending
  return <Pill tone={s.tone}>{s.label}</Pill>
}

/**
 * Where the referrer's commission on one exchange stands, read off the
 * server's own figures (no money math here): released / partly released /
 * waiting for release / —.
 */
export function CommissionStatusPill({
  commission,
}: {
  commission: MemberCommission
}) {
  if (commission.releasedCommission > 0 && commission.unreleasedCommission <= 0)
    return <Pill tone="green">Released</Pill>
  if (commission.releasedCommission > 0)
    return <Pill tone="accent">Partially released</Pill>
  if (commission.paidCommission > 0)
    return <Pill tone="accent">Waiting for release</Pill>
  return <Dash />
}
