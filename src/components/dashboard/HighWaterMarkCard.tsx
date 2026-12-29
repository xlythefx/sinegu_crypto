import { Award } from 'lucide-react'
import { fmtNum } from '../../lib/format'
import { MARK_RULE } from '../../lib/billing'

interface HighWaterMarkCardProps {
  value: number
  /** The coin filter is on: say this figure is not narrowed by it. */
  wholeAccount?: boolean
}

/** High-Water Mark card (gradient surface). The rule is the billing pages' own
 *  sentence: "Fees apply only on new highs" read as a fee on the part above
 *  the mark (2026-12-29). */
export default function HighWaterMarkCard({ value, wholeAccount = false }: HighWaterMarkCardProps) {
  return (
    <section
      className="rounded-card p-card border border-accent-line bg-[linear-gradient(160deg,var(--accentSoft),var(--surface))]"
      data-aos="fade-up"
      data-aos-delay="200"
    >
      <div className="flex items-center gap-2.5 mb-3.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border border-accent-line bg-accent-soft text-accent">
          <Award size={16} />
        </span>
        <div className="font-display text-[15px] font-extrabold">High-Water Mark</div>
        {wholeAccount && (
          <span
            className="ml-auto rounded-pill border border-hair bg-surface2 px-2 py-[2px] font-mono text-[10px] font-bold text-muted"
            title="The coin filter narrows trades. This figure belongs to the whole account."
          >
            Whole account
          </span>
        )}
      </div>
      <div className="font-mono text-[28px] font-extrabold tracking-[-0.6px] text-accent">
        ${fmtNum(value)}
      </div>
      <p className="mt-2 text-[11.5px] leading-normal text-muted">
        Your account’s best level so far. {MARK_RULE}
      </p>
    </section>
  )
}
