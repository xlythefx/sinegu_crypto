import { useState, type ReactNode } from 'react'
import { PiggyBank, TrendingUp } from 'lucide-react'
import { fmtMoney, fmtSignedMoney, fmtSignedPct } from '../../lib/format'
import type { ReturnOnDeposit } from '../../types/analytics'
import PnlBreakdown from '../ui/PnlBreakdown'

type Face = 'total' | 'deposit'

interface ReturnFlipCardProps {
  /** Each day's P&L over the balance it started with, added up (before fees). */
  totalReturnPct: number | null
  /** Closed-trade P&L in view, before fees. */
  totalReturnAbs: number
  totalReturnAbsNet: number
  returnOnDeposit: ReturnOnDeposit
  /** True when a symbol / strategy chip is active. */
  filtered: boolean
  /** Set when some trades in the totals carry no fee on record. */
  feesSince: string | null
  /** Lead with the after-fees figures (the "Profit shown" switch's default). */
  afterFees?: boolean
  /** Both faces' percentages after fees — read only when `afterFees`. */
  totalReturnPctNet?: number | null
  returnOnDepositPctNet?: number | null
}

const CARD =
  'rounded-card p-card border border-accent-line bg-[linear-gradient(160deg,var(--accentSoft),var(--surface))] flex flex-col gap-2'
const LABEL =
  'inline-flex items-center gap-[5px] text-[10.5px] font-extrabold tracking-[0.5px] text-faint uppercase pt-[5px]'
const VALUE = 'font-mono text-[27px] font-extrabold tracking-[-0.6px]'
const ICON_BTN =
  'flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border border-accent-line bg-accent-soft text-accent cursor-pointer transition-colors hover:bg-accent hover:text-on-accent'

interface FaceProps {
  active: boolean
  label: string
  value: string
  negative: boolean
  barPct: number
  hint: ReactNode
  note: string
  icon: typeof TrendingUp
  onFlip: () => void
  flipTitle: string
  face: Face
  onSelect: (face: Face) => void
}

/**
 * One side of the card. Both faces share this skeleton so they measure the
 * same height — the back is absolutely positioned over the front, which is
 * what sets the card's height.
 */
function CardFace({
  active,
  label,
  value,
  negative,
  barPct,
  hint,
  note,
  icon: Icon,
  onFlip,
  flipTitle,
  face,
  onSelect,
}: FaceProps) {
  // The inactive face stays in the DOM (it is mid-flip), so keep it out of
  // the tab order and off the accessibility tree.
  const tab = active ? 0 : -1

  return (
    <div className={`${CARD} h-full`} aria-hidden={!active}>
      <div className="flex items-start justify-between gap-2.5 mb-1">
        <span className={LABEL}>{label}</span>
        <button
          type="button"
          onClick={onFlip}
          tabIndex={tab}
          title={flipTitle}
          aria-label={flipTitle}
          className={ICON_BTN}
        >
          <Icon size={16} />
        </button>
      </div>

      <div className={`${VALUE} ${negative ? 'text-red' : 'text-accent'}`}>
        {value}
      </div>
      <div className="text-[11.5px] font-semibold text-muted">{hint}</div>

      <div className="mt-2 h-1.5 bg-surface2 rounded-[3px] overflow-hidden">
        <div
          className="h-full rounded-[3px] bg-[linear-gradient(90deg,var(--accent),var(--accentStrong,var(--accent)))] transition-[width] duration-500"
          style={{ width: `${barPct}%` }}
        />
      </div>

      <div className="flex items-center justify-between gap-2 mt-1.5">
        <span className="text-[10.5px] text-faint font-semibold truncate">
          {note}
        </span>
        {/* Which side is showing — and a shortcut straight to the other. */}
        <span className="flex items-center gap-1.5 shrink-0">
          {(['total', 'deposit'] as Face[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              tabIndex={tab}
              aria-label={
                id === 'total' ? 'Show total return' : 'Show return on deposit'
              }
              aria-pressed={face === id}
              className={`h-1.5 rounded-[3px] cursor-pointer transition-all ${
                face === id ? 'w-4 bg-accent' : 'w-1.5 bg-border hover:bg-muted'
              }`}
            />
          ))}
        </span>
      </div>
    </div>
  )
}

/**
 * The lead KPI card, flippable between two different questions:
 *
 *  - **Total Return** — each trading day's closed-trade P&L over the balance
 *    that day started with, added up over the dates in view (2026-11-30; the
 *    Date Range tile's Period Return). A deposit counts from its day, a
 *    withdrawal after that day's trades, so neither moves it. It used to be
 *    realized + unrealized over deposits − withdrawals ever, which a
 *    withdrawal shrank: +5.0% for a month that was +1.70%.
 *  - **Return on Deposit** — closed-trade P&L over the money actually paid
 *    in, ignoring withdrawals and always all-time.
 *
 * They answer different things and routinely disagree, which is the point of
 * putting them back to back rather than picking one.
 */
export default function ReturnFlipCard({
  totalReturnPct,
  totalReturnAbs,
  totalReturnAbsNet,
  returnOnDeposit,
  filtered,
  feesSince,
  afterFees = false,
  totalReturnPctNet = null,
  returnOnDepositPctNet = null,
}: ReturnFlipCardProps) {
  const [face, setFace] = useState<Face>('total')
  const flip = () => setFace((f) => (f === 'total' ? 'deposit' : 'total'))

  const bar = (pct: number | null) => Math.min(100, Math.max(0, pct ?? 0))
  const basis = afterFees ? 'after fees' : 'before fees'
  // What each face leads with; the hover always carries both.
  const totalPct = afterFees ? totalReturnPctNet : totalReturnPct
  const totalAbs = afterFees ? totalReturnAbsNet : totalReturnAbs
  const depositPct = afterFees ? returnOnDepositPctNet : returnOnDeposit.pct
  const depositAbs = afterFees ? returnOnDeposit.realized_net : returnOnDeposit.realized

  return (
    // h-full all the way down so the card still fills the KPI row when a
    // neighbouring card is the tallest — the back face is absolute and
    // contributes no height of its own.
    <div className="[perspective:1200px] h-full">
      <div
        className={`relative h-full transition-transform duration-500 ease-out [transform-style:preserve-3d] motion-reduce:transition-none ${
          face === 'deposit' ? '[transform:rotateY(180deg)]' : ''
        }`}
      >
        <div className="h-full [backface-visibility:hidden]">
          <CardFace
            active={face === 'total'}
            label={filtered ? 'Filtered Return' : 'Total Return'}
            // Two decimals, like the Period Return tile it now equals.
            value={totalPct === null ? '—' : fmtSignedPct(totalPct, 2)}
            negative={(totalPct ?? totalAbs) < 0}
            barPct={bar(totalPct)}
            hint={
              <>
                <PnlBreakdown gross={totalReturnAbs} net={totalReturnAbsNet} feesSince={feesSince}>
                  {fmtSignedMoney(totalAbs)}
                </PnlBreakdown>{' '}
                {filtered ? 'on the selection' : 'closed trades'} · {basis}
              </>
            }
            note={filtered ? 'Selected trades, daily %' : "Each day's %, added up"}
            icon={TrendingUp}
            onFlip={flip}
            flipTitle="Flip to return on deposit"
            face={face}
            onSelect={setFace}
          />
        </div>

        <div className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]">
          <CardFace
            active={face === 'deposit'}
            label="Return on Deposit"
            value={depositPct === null ? '—' : fmtSignedPct(depositPct, 2)}
            negative={(depositPct ?? depositAbs) < 0}
            barPct={bar(depositPct)}
            hint={
              returnOnDeposit.deposits > 0 ? (
                <>
                  <PnlBreakdown
                    gross={returnOnDeposit.realized}
                    net={returnOnDeposit.realized_net}
                    feesSince={feesSince}
                  >
                    {fmtSignedMoney(depositAbs)}
                  </PnlBreakdown>{' '}
                  on {fmtMoney(returnOnDeposit.deposits)} deposited · {basis}
                </>
              ) : (
                'No deposits on record yet'
              )
            }
            note={`All-time · ${returnOnDeposit.trades.toLocaleString('en-US')} closed trades`}
            icon={PiggyBank}
            onFlip={flip}
            flipTitle="Flip to total return"
            face={face}
            onSelect={setFace}
          />
        </div>
      </div>
    </div>
  )
}
