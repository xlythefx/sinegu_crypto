import { X } from 'lucide-react'
import { coinName } from '../../lib/dashboardCoins'

interface CoinChipsProps {
  /** Picked coin keys; renders nothing when empty. */
  coins: string[]
  onToggle: (key: string) => void
  onClear: () => void
}

/**
 * "Showing [LTC ×] [RENDER ×] Every coin" — says a page is narrowed by the
 * coin filter, with a way out of each coin and of all of them. Shared by the
 * Trading Dashboard and Positions, which read the same `?coins=` pick.
 */
export default function CoinChips({ coins, onToggle, onClear }: CoinChipsProps) {
  if (coins.length === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11.5px] font-bold text-muted">Showing</span>
      {coins.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => onToggle(k)}
          aria-label={`Remove ${coinName(k)}`}
          className="inline-flex min-h-[28px] items-center gap-1 rounded-pill border border-accent-line bg-accent-soft py-[3px] pr-1.5 pl-2.5 font-mono text-[11.5px] font-bold text-accent transition-colors hover:brightness-110"
        >
          {coinName(k)}
          <X size={12} />
        </button>
      ))}
      <button
        type="button"
        onClick={onClear}
        className="min-h-[28px] px-1.5 text-[11.5px] font-bold text-muted underline-offset-2 hover:text-text hover:underline"
      >
        Every coin
      </button>
    </div>
  )
}
