import { Receipt } from 'lucide-react'
import { useFeeBasis } from '../../context/FeeBasisContext'
import type { FeeBasis } from '../../lib/feeBasis'

const OPTIONS: { basis: FeeBasis; label: string; hint: string }[] = [
  {
    basis: 'net',
    label: 'After fees',
    hint: 'What landed in your account: the exchange’s commission and funding taken out.',
  },
  {
    basis: 'gross',
    label: 'Before fees',
    hint: 'The strategy’s result on price alone, before the exchange’s fees.',
  },
]

/**
 * "Profit shown: After fees | Before fees" — the page-level switch every P&L
 * figure, curve and ratio below it follows (`useFeeBasis`). After fees is the
 * default; the choice is remembered on this device for every page.
 */
export default function FeeBasisSwitch({ className = '' }: { className?: string }) {
  const { basis, setBasis } = useFeeBasis()

  return (
    <div className={`flex flex-wrap items-center justify-end gap-x-2.5 gap-y-1.5 ${className}`}>
      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-muted">
        <Receipt size={13} className="text-faint" />
        Profit shown
      </span>
      <div
        role="group"
        aria-label="Profit shown"
        className="flex gap-[3px] rounded-seg border border-hair bg-surface2 p-1"
      >
        {OPTIONS.map((o) => (
          <button
            key={o.basis}
            type="button"
            title={o.hint}
            aria-pressed={basis === o.basis}
            onClick={() => setBasis(o.basis)}
            className={`min-h-[30px] rounded-btn border px-3 font-body text-[12px] transition-colors ${
              basis === o.basis
                ? 'border-border bg-surface font-bold text-text'
                : 'border-transparent bg-transparent font-semibold text-muted hover:text-text'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}
