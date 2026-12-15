import type { ReactNode } from 'react'
import { Info } from 'lucide-react'
import { Segmented, type SegmentedOption } from '../../../ui/filters'
import { EmptyNote } from '../../insights/parts'
import { measurable, type SlipBasis } from '../../../../lib/executionFills'
import { fmtMediumDate } from '../../../../lib/format'
import type { ExecutionFill, ExecutionRole } from '../../../../types/execution'
import { BASIS_WORDS, ROLE_COLOR, ROLE_LABEL } from './constants'

/**
 * Pieces shared by the tabs that work from every fill (2026-12-15): Speed vs
 * price, Heatmap, Forecast and Every fill.
 */

const BASES: SegmentedOption<SlipBasis>[] = [
  { value: 'signal', label: 'Against the alert' },
  { value: 'arrival', label: 'Our own part' },
]

/**
 * What a fill is measured against: the alert's price (all of it, TradingView's
 * delay included) or the market when the alert reached us (our own part,
 * quotes from 13 Dec 2026). One choice for every tab, in the URL (`?vs=`).
 */
export function BasisSwitch({ value, onChange }: { value: SlipBasis; onChange: (v: SlipBasis) => void }) {
  return <Segmented size="sm" value={value} onChange={onChange} options={BASES} ariaLabel="Measure against" />
}

export function RoleLegend({ roles }: { roles: ExecutionRole[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-muted">
      {roles.map((r) => (
        <span key={r} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: ROLE_COLOR[r] }} aria-hidden="true" />
          {ROLE_LABEL[r]}
        </span>
      ))}
    </div>
  )
}

/** The controls row above a tab's cards. */
export function TabBar({ children }: { children: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-card border border-border bg-surface px-4 py-3 sm:px-5">
      {children}
    </div>
  )
}

/** A labelled control inside a TabBar. */
export function TabControl({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.6px] text-muted">{label}</span>
      {children}
    </div>
  )
}

/**
 * How much of the view the chosen basis can measure (2026-12-15). Without it
 * "Our own part" quietly drew 100 of 1,277 fills under a "Last 30 days"
 * label. Silent when every fill is measured.
 */
export function MeasuredNote({
  fills,
  basis,
  from,
  start,
}: {
  fills: ExecutionFill[]
  basis: SlipBasis
  from?: string
  /** measuredFrom(): where per-day and per-month totals start (tabs that add up days). */
  start?: string
}) {
  const total = fills.length
  const shown = measurable(fills, basis).length
  if (total === 0 || shown === total) return null
  const why =
    basis === 'arrival'
      ? 'Binance’s price when the alert arrived is recorded from Dec 13, 2026.'
      : 'The sub-master’s alerts (QuantLab) carry no price, and before Dec 13, 2026 there is no market price on arrival to use instead.'
  return (
    <p className="mb-4 flex items-start gap-2 rounded-row border border-border bg-surface2 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-muted">
      <Info size={15} className="mt-0.5 flex-none text-accent" />
      <span>
        <b className="text-text">
          {shown.toLocaleString()} of {total.toLocaleString()} fills
        </b>{' '}
        in this view can be measured against {BASIS_WORDS[basis]}. {why}
        {start && from && start > from && ` Totals per day and per month count from ${fmtMediumDate(start)}.`}
        {basis === 'arrival' && ' “Against the alert” covers more fills.'}
      </span>
    </p>
  )
}

/** The API in use is older than the per-fill list. */
export function NoFillList() {
  return (
    <EmptyNote>
      This view needs the newer API (every fill, sent from 15 Dec 2026). Reload once it is deployed.
    </EmptyNote>
  )
}

/** A floating read-out beside the pointer, kept inside the chart. */
export function HoverBox({ x, width, top = 8, children }: { x: number; width: number; top?: number; children: ReactNode }) {
  return (
    <div
      className="pointer-events-none absolute z-10 max-w-[260px] rounded-card border border-border bg-surface2/97 px-3 py-2 text-[12px] backdrop-blur-sm"
      style={{ left: x, top, transform: `translateX(${x > width * 0.6 ? 'calc(-100% - 12px)' : '12px'})` }}
    >
      {children}
    </div>
  )
}

