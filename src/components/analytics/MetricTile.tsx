import type { LucideIcon } from 'lucide-react'
import InfoTip from './InfoTip'
import PnlBreakdown from '../ui/PnlBreakdown'

export type Tone = 'pos' | 'neg' | 'accent' | ''

const toneText: Record<Tone, string> = {
  pos: 'text-green',
  neg: 'text-red',
  accent: 'text-accent',
  '': '',
}

interface MetricTileProps {
  label: string
  value: string
  tone?: Tone
  sub?: string
  subTone?: Tone
  icon?: LucideIcon
  iconTone?: Tone
  /** What the figure means, behind a tap-able ⓘ. */
  tooltip?: string
  /** A before-fees money value: wraps it in the before / fees / after hover. */
  breakdown?: { gross: number; net: number; feesSince?: string | null }
  /** `tile` (default): a boxed stat for a grid. `row`: label left, figure
   *  right, for the narrow metrics column (2026-12-09). */
  layout?: 'tile' | 'row'
}

/** A stat used across the analytics metric cards: optional icon + label
 *  (+ ⓘ explanation), bold value, muted sub line. */
export default function MetricTile({
  label,
  value,
  tone = '',
  sub,
  subTone = '',
  icon: Icon,
  iconTone = 'accent',
  tooltip,
  breakdown,
  layout = 'tile',
}: MetricTileProps) {
  const icon = Icon && (
    <span className={`flex items-center flex-none ${toneText[iconTone] || 'text-accent'}`}>
      <Icon size={layout === 'row' ? 14 : 13} strokeWidth={2.5} aria-hidden="true" />
    </span>
  )
  const figure = breakdown ? (
    <PnlBreakdown gross={breakdown.gross} net={breakdown.net} feesSince={breakdown.feesSince}>
      {value}
    </PnlBreakdown>
  ) : (
    value
  )
  const subLine = sub && (
    <div className={`text-[11.5px] font-semibold ${subTone ? toneText[subTone] : 'text-muted'}`}>{sub}</div>
  )

  if (layout === 'row') {
    return (
      <div className="flex min-h-[48px] items-center gap-3 border-b border-hair py-2 last:border-b-0">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {icon}
          <span className="min-w-0 text-[13.5px] font-semibold">{label}</span>
          {tooltip && <InfoTip label={label} text={tooltip} />}
        </div>
        <div className="flex min-w-0 flex-col items-end text-right">
          <div className={`font-mono text-[15px] font-extrabold tracking-[-0.2px]${tone ? ` ${toneText[tone]}` : ''}`}>
            {figure}
          </div>
          {subLine}
        </div>
      </div>
    )
  }

  return (
    <div className="bg-surface2 border border-hair rounded-row py-[13px] px-[14px] flex flex-col gap-[5px]">
      <div className="flex items-center gap-1.5 min-w-0">
        {icon}
        <span className="text-[10.5px] font-extrabold tracking-[0.5px] text-faint uppercase min-w-0">
          {label}
        </span>
        {tooltip && <InfoTip label={label} text={tooltip} className="ml-auto -my-1" />}
      </div>
      <div className={`font-mono text-[18px] font-extrabold tracking-[-0.2px]${tone ? ` ${toneText[tone]}` : ''}`}>
        {figure}
      </div>
      {subLine}
    </div>
  )
}
