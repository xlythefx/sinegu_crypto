import { AlertCircle, ArrowRightCircle, Calendar, Clock, DollarSign, Receipt, TrendingUp } from 'lucide-react'
import { MARK_RULE } from '../../lib/billing'
import { fmtMoney } from '../../lib/format'

const SECTIONS = [
  {
    icon: Calendar,
    title: "When you're billed",
    body: "On the 1st of each month we create an invoice for the previous month's performance. No profit that month means no fee.",
  },
  {
    icon: DollarSign,
    title: 'What you pay',
    body: 'A 20% share of your profit only. Your exact percentage is shown on each invoice — you are never charged on losses.',
  },
  {
    icon: TrendingUp,
    title: 'High-Water Mark (HWM)',
    body: `Your high-water mark is your account’s best level so far. ${MARK_RULE}`,
  },
  {
    icon: Clock,
    title: 'Due date & payment',
    body: 'Your invoice is due on the 4th. We remind you on the 2nd and 3rd, and trading pauses on the 4th if it is still unpaid. Pay from the invoice’s page: in crypto (USDT on the TRC20 network), or by card where the invoice shows a card button.',
  },
]

/**
 * Sticky "How billing works" explainer beside the invoice list. The smallest
 * bill comes from the API, so the card never states a rule that is off.
 */
export default function BillingHelpSidebar({ minimumBill = null }: { minimumBill?: number | null }) {
  const sections = minimumBill
    ? [
        ...SECTIONS.slice(0, 2),
        {
          icon: ArrowRightCircle,
          title: `Bills under ${fmtMoney(minimumBill)}`,
          body: `A small amount is not billed on its own. It moves to the next month’s bill until the total reaches ${fmtMoney(minimumBill)}. You pay the same money, in fewer payments.`,
        },
        ...SECTIONS.slice(2),
      ]
    : SECTIONS
  return (
    <aside className="sticky top-5" data-aos="fade-up" data-aos-delay={120}>
      <div className="rounded-card border p-card border-accent-line bg-[linear-gradient(160deg,var(--accentSoft),var(--surface))]">
        <div className="flex gap-3 items-start pb-4 mb-1 border-b border-hair">
          <span className="w-[38px] h-[38px] flex-shrink-0 grid place-items-center rounded-[11px] bg-[var(--bubble)] border border-accent-line text-accent">
            <Receipt size={18} />
          </span>
          <div>
            <h3 className="text-[15px] font-bold mb-1">How billing works</h3>
            <p className="text-[12px] text-muted leading-[1.45]">
              No subscriptions. Start earning right away and pay only in profit
              shares.
            </p>
          </div>
        </div>

        {sections.map((s) => (
          <section key={s.title} className="pt-3.5">
            <p className="flex items-center gap-[7px] text-[12.5px] font-bold text-text mb-1">
              <s.icon size={15} className="text-accent shrink-0" /> {s.title}
            </p>
            <p className="text-[12px] text-muted leading-[1.5] pl-[22px]">{s.body}</p>
          </section>
        ))}

        <p className="flex items-start gap-[7px] text-[11.5px] font-semibold text-accent mt-4 pt-3.5 border-t border-hair">
          <AlertCircle size={14} className="shrink-0 mt-px" />
          Trading is paused on an account with an overdue invoice until it is paid.
        </p>
      </div>
    </aside>
  )
}
