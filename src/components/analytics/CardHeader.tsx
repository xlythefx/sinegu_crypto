import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

interface CardHeaderProps {
  icon: LucideIcon
  title: ReactNode
  subtitle?: ReactNode
  /** Controls at the header's right end (tabs, a menu, a headline figure). */
  actions?: ReactNode
  /** Keep the actions on the title's line even on a phone (a single icon
   *  button); by default wide actions drop under the title when short of room. */
  nowrap?: boolean
  className?: string
}

/**
 * The analytics card header (DESIGN.md, "Card anatomy"): gold icon chip, a
 * 15px display title, a 12.5px muted line under it, optional actions on the
 * right. One component, so the 14 cards that each carried their own copy of
 * this markup cannot drift apart. The title is an `h2` so a screen reader can
 * jump card to card.
 */
export default function CardHeader({ icon: Icon, title, subtitle, actions, nowrap = false, className = '' }: CardHeaderProps) {
  return (
    <div className={`flex ${nowrap ? '' : 'flex-wrap '}items-start justify-between gap-x-3 gap-y-2.5 mb-3.5 ${className}`}>
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border border-accent-line bg-accent-soft text-accent">
          <Icon size={16} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-[15px] font-extrabold leading-snug">{title}</h2>
          {subtitle && <div className="mt-px text-[12.5px] text-muted">{subtitle}</div>}
        </div>
      </div>
      {actions && <div className="flex min-w-0 items-center gap-2">{actions}</div>}
    </div>
  )
}
