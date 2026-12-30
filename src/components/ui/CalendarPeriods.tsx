import { useState, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import type { CalendarView } from '../../hooks/useCalendarView'
import { periodLabel, type CalendarPeriod, type PeriodDayFigure } from '../../lib/calendarPeriods'
import { fmtShortDate, fmtSignedMoney, fmtSignedPct } from '../../lib/format'
import { Segmented } from './filters'
import PnlBreakdown from './PnlBreakdown'
import WeekTradesModal, { type WeekCell } from './WeekTradesModal'

const VIEW_OPTIONS = [
  { value: 'daily' as const, label: 'Daily' },
  { value: 'weekly' as const, label: 'Weekly' },
  { value: 'monthly' as const, label: 'Monthly' },
]

/** What a click does in each view, for the calendar's subtitle. */
export const CALENDAR_HINT: Record<CalendarView, string> = {
  daily: ' · click a day for its trades',
  weekly: ' · click a week for its trades',
  monthly: '',
}

const tone = (n: number) => (n === 0 ? 'text-muted' : n > 0 ? 'text-green' : 'text-red')

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** The Daily / Weekly / Monthly switch in a P&L calendar's header. */
export function CalendarViewSwitch({
  view,
  onChange,
}: {
  view: CalendarView
  onChange: (view: CalendarView) => void
}) {
  return (
    <Segmented<CalendarView>
      size="sm"
      ariaLabel="Show this month by day, by week or as a whole"
      value={view}
      onChange={onChange}
      options={VIEW_OPTIONS}
    />
  )
}

/** "November 2026: +$271.50 · +1.60%", the month's total above the day grid. */
export function CalendarMonthTotal({
  label,
  month,
}: {
  label: string
  month: CalendarPeriod | null
}) {
  if (!month || month.tradingDays === 0) return null
  return (
    <div className="mb-3 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[12.5px] text-muted">
      <span className="font-semibold">{label} total</span>
      <PeriodAmount period={month} heading={label}>
        <span className={`font-mono font-bold tabular-nums ${tone(month.pnl)}`}>
          {fmtSignedMoney(month.pnl)}
        </span>
      </PeriodAmount>
      {month.pct !== null && (
        <span className={`font-mono font-bold tabular-nums ${tone(month.pct)}`}>
          {fmtSignedPct(month.pct, 2)}
        </span>
      )}
    </div>
  )
}

/** Before / after fees behind a period's figure. */
function PeriodAmount({
  period,
  heading,
  hoverOnly = false,
  children,
}: {
  period: CalendarPeriod
  heading: string
  /** Inside a button, whose tap has its own job. */
  hoverOnly?: boolean
  children: ReactNode
}) {
  return (
    <PnlBreakdown
      hoverOnly={hoverOnly}
      gross={period.gross}
      net={period.net}
      heading={heading}
      note={
        period.daysWithoutFee > 0
          ? `${plural(period.daysWithoutFee, 'day')} with no exchange fee on record.`
          : undefined
      }
    >
      {children}
    </PnlBreakdown>
  )
}

interface CalendarPeriodsProps {
  view: 'weekly' | 'monthly'
  /** "November 2026" */
  monthLabel: string
  /** The month's days, for the trades behind a week. */
  cells: WeekCell[]
  /** The "Profit shown" switch. */
  afterFees: boolean
  weeks: CalendarPeriod[]
  month: CalendarPeriod | null
  /** The $ / % switch: which figure leads. */
  showPct: boolean
  /** The days have not loaded (or failed to): show no figure, never $0. */
  ready: boolean
}

/** A P&L calendar's month by week, or as a whole, in place of the day grid. */
export default function CalendarPeriods({
  view,
  monthLabel,
  cells,
  afterFees,
  weeks,
  month,
  showPct,
  ready,
}: CalendarPeriodsProps) {
  /** First day of the week whose trades are open. */
  const [openWeek, setOpenWeek] = useState<string | null>(null)
  if (!ready || !month) return <div className="min-h-[180px]" aria-hidden="true" />
  const open = weeks.find((w) => w.from === openWeek)

  return (
    <div>
      {view === 'weekly' ? (
        <div className="flex flex-col gap-2">
          {weeks.map((w) => (
            <PeriodRow
              key={w.from}
              label={periodLabel(w.from, w.to)}
              period={w}
              showPct={showPct}
              onOpen={w.tradingDays > 0 ? () => setOpenWeek(w.from) : undefined}
            />
          ))}
          <PeriodRow label={monthLabel} period={month} showPct={showPct} isTotal />
        </div>
      ) : (
        <MonthFigures label={monthLabel} month={month} showPct={showPct} />
      )}
      <p className="mt-3 text-[11.5px] leading-relaxed text-faint">
        Each % is its days’ % added up.
        {view === 'weekly' && ' Weeks run Sunday to Saturday and count this month’s days only.'}
        {month.unmeasuredDays > 0 &&
          ` ${plural(month.unmeasuredDays, 'day')} left out of the %: no balance on record.`}
      </p>
      {open && (
        <WeekTradesModal
          week={open}
          cells={cells}
          afterFees={afterFees}
          onClose={() => setOpenWeek(null)}
        />
      )}
    </div>
  )
}

interface ShownFigure {
  text: string
  /** By its own sign: a month can lose dollars and still add up to a + %. */
  color: string
}

/** The two figures of a period, the one the switch asked for first. */
function leadAndSecond(
  pnl: number,
  pct: number | null,
  showPct: boolean,
): { lead: ShownFigure; second: ShownFigure | null } {
  const money = { text: fmtSignedMoney(pnl), color: tone(pnl) }
  if (pct === null) return { lead: money, second: null }
  const percent = { text: fmtSignedPct(pct, 2), color: tone(pct) }
  return showPct ? { lead: percent, second: money } : { lead: money, second: percent }
}

function PeriodRow({
  label,
  period,
  showPct,
  isTotal = false,
  onOpen,
}: {
  label: string
  period: CalendarPeriod
  showPct: boolean
  isTotal?: boolean
  /** Opens the period's trades; absent = the row is not clickable. */
  onOpen?: () => void
}) {
  const { lead, second } = leadAndSecond(period.pnl, period.pct, showPct)
  const box = `flex w-full items-center justify-between gap-3 rounded-row border py-3 px-3.5 text-left ${
    isTotal ? 'border-accent-line bg-accent-soft' : 'border-hair bg-surface2'
  }`
  const body = (
    <>
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] font-bold">{label}</div>
        <div className="mt-0.5 text-[11.5px] text-muted">
          {period.tradingDays === 0
            ? 'No closed trades'
            : `${plural(period.trades, 'trade')} · ${period.greenDays} green / ${period.redDays} red`}
        </div>
      </div>
      {period.tradingDays === 0 ? (
        <span className="font-mono text-[15px] font-bold text-faint">—</span>
      ) : (
        <div className="flex flex-none flex-col items-end gap-0.5">
          <PeriodAmount period={period} heading={label} hoverOnly={onOpen !== undefined}>
            <span className={`font-mono text-[15px] font-extrabold tabular-nums ${lead.color}`}>
              {lead.text}
            </span>
          </PeriodAmount>
          {second !== null && (
            <span className={`font-mono text-[11.5px] font-bold tabular-nums ${second.color}`}>
              {second.text}
            </span>
          )}
        </div>
      )}
    </>
  )
  if (!onOpen) return <div className={box}>{body}</div>
  return (
    <button
      type="button"
      className={`${box} cursor-pointer text-text transition-colors hover:border-accent`}
      onClick={onOpen}
    >
      {body}
      <ChevronRight size={16} className="-ml-1 flex-none text-faint" aria-hidden="true" />
    </button>
  )
}

function MonthFigures({
  label,
  month,
  showPct,
}: {
  label: string
  month: CalendarPeriod
  showPct: boolean
}) {
  if (month.tradingDays === 0)
    return (
      <div className="rounded-row border border-hair bg-surface2 py-10 px-4 text-center text-[13.5px] text-muted">
        No closed trades in {label}.
      </div>
    )
  const { lead, second } = leadAndSecond(month.pnl, month.pct, showPct)
  return (
    <div className="flex flex-col gap-2.5">
      <div className="rounded-row border border-accent-line bg-accent-soft p-4">
        <TileLabel>{label}</TileLabel>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <PeriodAmount period={month} heading={label}>
            <span className={`font-mono text-[26px] font-extrabold leading-tight tabular-nums ${lead.color}`}>
              {lead.text}
            </span>
          </PeriodAmount>
          {second !== null && (
            <span className={`font-mono text-[18px] font-bold tabular-nums ${second.color}`}>
              {second.text}
            </span>
          )}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2.5 max-[640px]:grid-cols-2">
        <DayTile label="Best day" day={month.best} showPct={showPct} />
        <DayTile label="Worst day" day={month.worst} showPct={showPct} />
        <Tile
          label="Average day"
          value={fmtSignedMoney(month.pnl / month.tradingDays)}
          valueTone={tone(month.pnl)}
          sub="per day with a closed trade"
        />
        <Tile label="Green days" value={String(month.greenDays)} valueTone="text-green" sub={`of ${month.tradingDays} trading days`} />
        <Tile label="Red days" value={String(month.redDays)} valueTone="text-red" sub={`of ${month.tradingDays} trading days`} />
        <Tile label="Trades closed" value={String(month.trades)} sub={`on ${plural(month.tradingDays, 'day')}`} />
      </div>
    </div>
  )
}

function TileLabel({ children }: { children: ReactNode }) {
  return (
    <div className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.07em] text-faint">
      {children}
    </div>
  )
}

function DayTile({
  label,
  day,
  showPct,
}: {
  label: string
  day: PeriodDayFigure | null
  showPct: boolean
}) {
  if (!day) return null
  const { lead, second } = leadAndSecond(day.pnl, day.pct, showPct)
  return (
    <Tile
      label={label}
      value={lead.text}
      valueTone={lead.color}
      sub={[fmtShortDate(day.iso), second?.text].filter(Boolean).join(' · ')}
    />
  )
}

function Tile({
  label,
  value,
  sub,
  valueTone = 'text-text',
}: {
  label: string
  value: string
  sub: string
  valueTone?: string
}) {
  return (
    <div className="min-w-0 rounded-row border border-hair bg-surface2 py-3 px-3.5">
      <TileLabel>{label}</TileLabel>
      <div className={`mt-1 font-mono text-[18px] font-extrabold tabular-nums max-[480px]:text-[15px] ${valueTone}`}>
        {value}
      </div>
      <div className="mt-0.5 text-[11.5px] text-muted">{sub}</div>
    </div>
  )
}
