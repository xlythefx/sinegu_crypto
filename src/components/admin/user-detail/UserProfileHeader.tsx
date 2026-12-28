import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, LogIn, MessageCircle, Phone, Send, UserPlus, Users } from 'lucide-react'
import UserAvatar from '../../ui/UserAvatar'
import InfoTip from '../../analytics/InfoTip'
import { RoleBadge, StatusBadge } from '../badges'
import TradingBadge from '../users/TradingBadge'
import { fmtMediumDate, fmtMoney } from '../../../lib/format'
import { formatWhatsapp, whatsappUrl } from '../../../lib/whatsapp'
import type { AdminUserDetail } from '../../../types/admin'

interface UserProfileHeaderProps {
  user: AdminUserDetail
  /** Shown at the end of the meta line; absent for a read-only collaborator. */
  referralsCount?: number
  /** Buttons at the right end (P&L card, …). */
  actions?: ReactNode
}

const META = 'inline-flex min-h-6 items-center gap-1.5 whitespace-nowrap'
const META_LINK = `${META} transition-colors duration-150 hover:text-accent`

/**
 * Who this is, in one slim card (2026-12-28): avatar, name, the three badges
 * (status, role, is the bot trading for them), what they owe, and one line of
 * facts. It used to open with a 160px cover picture nobody set; the room now
 * goes to the figures under it.
 */
export default function UserProfileHeader({ user, referralsCount, actions }: UserProfileHeaderProps) {
  const telegram = user.contacts?.telegram?.replace(/^@/, '')
  return (
    <section className="mb-stack rounded-card border border-border bg-surface p-card" data-aos="fade-up">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <span className="flex-none">
          <UserAvatar user={{ name: user.name, user_profile: user.user_profile }} size={56} />
        </span>

        <div className="min-w-0 flex-1 basis-[260px]">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <h1 className="min-w-0 truncate font-display text-[18px] font-extrabold tracking-[-0.3px]">
              {user.name || '—'}
            </h1>
            <StatusBadge status={user.status} />
            <RoleBadge role={user.type} />
            {/* Trading and money at a glance (full admins; the admin audit, 2026-11-11). */}
            {user.standing && <TradingBadge verdict={user.standing.trading} full />}
            {user.standing && user.standing.owes.amount > 0 && (
              <span
                className={`rounded-pill px-[9px] py-[3px] text-[10.5px] font-bold ${
                  user.standing.owes.overdue
                    ? 'bg-[color-mix(in_srgb,var(--red)_16%,transparent)] text-red'
                    : 'bg-[color-mix(in_srgb,var(--accent)_18%,transparent)] text-accent'
                }`}
              >
                Owes {fmtMoney(user.standing.owes.amount)}
                {user.standing.owes.overdue ? ' · overdue' : ''}
              </span>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted">
            <span className="min-w-0 break-all">{user.email}</span>
            {user.created_at && (
              <span className={META}>
                <CalendarDays size={13} className="text-faint" aria-hidden="true" />
                Joined {fmtMediumDate(user.created_at)}
              </span>
            )}
            {/* Written at sign-in only, so it is the last SIGN-IN, not activity. */}
            {user.last_activity && (
              <span className={META}>
                <LogIn size={13} className="text-faint" aria-hidden="true" />
                Last sign-in {fmtMediumDate(user.last_activity)}
              </span>
            )}
            {telegram && (
              <a href={`https://t.me/${telegram}`} target="_blank" rel="noreferrer" className={META_LINK}>
                <Send size={13} className="text-faint" aria-hidden="true" />
                <span className="sr-only">Telegram: </span>@{telegram}
              </a>
            )}
            {user.contacts?.whatsapp && (
              <a href={whatsappUrl(user.contacts.whatsapp)} target="_blank" rel="noreferrer" className={META_LINK}>
                <Phone size={13} className="text-faint" aria-hidden="true" />
                <span className="sr-only">WhatsApp: </span>
                {formatWhatsapp(user.contacts.whatsapp)}
              </a>
            )}
            {user.contacts?.discord && (
              <span className={META}>
                <MessageCircle size={13} className="text-faint" aria-hidden="true" />
                <span className="sr-only">Discord: </span>
                {user.contacts.discord}
                {user.contacts.discord_linked && <span className="text-faint">(confirmed)</span>}
              </span>
            )}
            {(telegram || user.contacts?.whatsapp || user.contacts?.discord) && (
              <InfoTip
                label="a typed contact"
                text="Telegram and WhatsApp are typed by the person and never checked. A Discord marked “confirmed” was linked through Discord sign-in."
                className="-my-1 -ml-2"
              />
            )}
            {user.referred_by && (
              <span className={META}>
                <UserPlus size={13} className="text-faint" aria-hidden="true" />
                Referred by
                <Link
                  to={`/admin/users/${user.referred_by.uni_id}`}
                  className="font-semibold text-text transition-colors duration-150 hover:text-accent"
                >
                  {user.referred_by.name}
                </Link>
              </span>
            )}
            {referralsCount !== undefined && (
              <span className={META}>
                <Users size={13} className="text-faint" aria-hidden="true" />
                {referralsCount} {referralsCount === 1 ? 'referral' : 'referrals'}
              </span>
            )}
          </div>
        </div>

        {actions && <div className="flex flex-none flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </section>
  )
}
