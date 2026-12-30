import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { periodLabel, type CalendarDayCell, type CalendarPeriod } from '../../lib/calendarPeriods'
import { displaySymbol } from '../../lib/chart'
import { fmtDateTimeUtc, fmtMediumDate, fmtSignedMoney, fmtSignedPct } from '../../lib/format'
import type { FeeSource } from '../../types/dashboard'
import FeeLine from '../positions/FeeLine'

/** What both calendars' trades carry (the trader's DayTrade, the admin's). */
export interface WeekTrade {
  symbol: string
  position_side: string
  /** After fees; null = the exchange has not reported it yet. */
  realized_pnl: number | null
  exchange_fee: number | null
  fee_source: FeeSource
  strategy: string | null
  closed_at: string
  /** Owner, on a calendar pooling several users. */
  name?: string
}

export interface WeekCell extends CalendarDayCell {
  data: (Omit<NonNullable<CalendarDayCell['data']>, 'trades'> & { trades: WeekTrade[] }) | null
}

const tone = (n: number) => (n === 0 ? 'text-muted' : n > 0 ? 'text-green' : 'text-red')

/** Every trade of one calendar week, grouped by day: the weekly view's twin
 *  of the day popup. Figures follow the "Profit shown" switch. */
export default function WeekTradesModal({
  week,
  cells,
  afterFees,
  onClose,
}: {
  week: CalendarPeriod
  /** The month's cells; the week's own are picked by date. */
  cells: WeekCell[]
  afterFees: boolean
  onClose: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const label = periodLabel(week.from, week.to)
  const days = cells.filter((c) => c.data && c.iso >= week.from && c.iso <= week.to)

  // Portaled: the calendar card is transformed by AOS, which would trap `fixed`.
  return createPortal(
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Trades for ${label}`}
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-[540px] flex-col overflow-hidden rounded-card border border-border bg-surface"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-hair py-4 px-5">
          <div className="min-w-0">
            <div className="font-display text-[17px] font-extrabold">{label}</div>
            <div className="mt-0.5 text-[12.5px] text-muted">
              {week.trades} trade{week.trades === 1 ? '' : 's'} ·{' '}
              {afterFees ? 'after fees' : 'before fees'}{' '}
              <Figure pnl={week.pnl} pct={week.pct} />
            </div>
            <div className="mt-0.5 text-[11.5px] text-faint">UTC days · close times in UTC</div>
          </div>
          <button
            type="button"
            className="inline-flex h-[30px] w-[30px] shrink-0 cursor-pointer items-center justify-center rounded-btn border border-border bg-surface text-muted hover:border-accent hover:text-text"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex flex-col gap-5 overflow-y-auto p-4">
          {days.map(({ iso, data }) =>
            data ? (
              <section key={iso}>
                <div className="mb-2 flex items-baseline justify-between gap-3 px-1 text-[12.5px]">
                  <h3 className="font-bold">{fmtMediumDate(iso)}</h3>
                  <Figure
                    pnl={afterFees ? data.total : data.total_gross}
                    pct={afterFees ? data.pct : data.pct_gross}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  {data.trades.map((t, i) => (
                    <TradeRow key={`${t.symbol}-${t.closed_at}-${i}`} trade={t} afterFees={afterFees} />
                  ))}
                </div>
              </section>
            ) : null,
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

function Figure({ pnl, pct }: { pnl: number; pct: number | null }) {
  return (
    <span className="whitespace-nowrap font-mono font-bold">
      <span className={tone(pnl)}>{fmtSignedMoney(pnl)}</span>
      {pct !== null && <span className={tone(pct)}> ({fmtSignedPct(pct, 2)})</span>}
    </span>
  )
}

function TradeRow({ trade: t, afterFees }: { trade: WeekTrade; afterFees: boolean }) {
  const pnl =
    t.realized_pnl === null || afterFees ? t.realized_pnl : t.realized_pnl + (t.exchange_fee ?? 0)
  return (
    <div className="flex items-center justify-between gap-3 rounded-row border border-hair bg-surface2 py-2.5 px-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="text-[13.5px] font-bold">{displaySymbol(t.symbol)}</span>
          <span
            className={`font-mono text-[10.5px] font-semibold ${t.position_side === 'SHORT' ? 'text-red' : 'text-green'}`}
          >
            {t.position_side}
          </span>
          {t.name && <span className="text-[11.5px] font-semibold text-muted">{t.name}</span>}
        </div>
        <div className="mt-0.5 text-[11.5px] text-faint">
          {fmtDateTimeUtc(t.closed_at)}
          {t.strategy && ` · ${t.strategy}`}
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-[3px]">
        {pnl === null ? (
          <span className="text-[12.5px] font-semibold text-faint">Result pending</span>
        ) : (
          <span className={`font-mono text-[13.5px] font-extrabold ${tone(pnl)}`}>
            {fmtSignedMoney(pnl)}
          </span>
        )}
        <FeeLine fee={t.exchange_fee} source={t.fee_source} align="end" />
      </div>
    </div>
  )
}
