import { useMemo, useState, type ReactNode } from 'react'
import { Grid3x3 } from 'lucide-react'
import { InsightCard, EmptyNote } from '../../insights/parts'
import { Segmented, type SegmentedOption } from '../../../ui/filters'
import { BasisSwitch, MeasuredNote, NoFillList, TabBar, TabControl } from './parts'
import { BASIS_WORDS } from './constants'
import { TONE_TEXT, fmtNotional, fmtPctOfBps, fmtUsdShort, slipTone, slipWords } from '../../../../lib/execution'
import { heatmap, type HeatCell, type HeatRow, type HeatRows, type SlipBasis } from '../../../../lib/executionFills'
import type { ExecutionFill } from '../../../../types/execution'

type Measure = 'price' | 'dollars' | 'fills'

const ROWS: SegmentedOption<HeatRows>[] = [
  { value: 'coin', label: 'Coin' },
  { value: 'weekday', label: 'Day of week' },
]
const MEASURES: SegmentedOption<Measure>[] = [
  { value: 'price', label: 'Price %' },
  { value: 'dollars', label: 'Dollars' },
  { value: 'fills', label: 'Fills' },
]

const HOURS = Array.from({ length: 24 }, (_, h) => h)
const hh = (h: number) => String(h).padStart(2, '0')

/** A cell's number for the chosen measure; null = nothing to colour. */
function valueOf(c: HeatCell | null, m: Measure): number | null {
  if (!c || c.fills === 0) return null
  if (m === 'fills') return c.fills
  if (m === 'dollars') return c.costUsd
  return c.bps
}

interface Props {
  fills: ExecutionFill[]
  basis: SlipBasis
  onBasis: (b: SlipBasis) => void
  /** Narrow the whole page to one coin (a click on its row). */
  onPickCoin: (coin: string) => void
}

/**
 * When and where fills cost the most (2026-12-15): a grid of coins (or days
 * of the week) against the UTC hour the alert arrived. Red = worse than the
 * yardstick, green = better, deeper = more; the strongest 5 % of cells all
 * read as full colour so one wild cell does not wash the rest out. "All"
 * on top adds every row; the right-hand column each row's total.
 */
export default function HeatmapTab({ fills, basis, onBasis, onPickCoin }: Props) {
  const [rowsBy, setRowsBy] = useState<HeatRows>('coin')
  const [measure, setMeasure] = useState<Measure>('price')
  const [hover, setHover] = useState<{ row: string; hour: number | null; cell: HeatCell } | null>(null)
  const map = useMemo(() => heatmap(fills, rowsBy, basis), [fills, rowsBy, basis])

  const bound = useMemo(() => {
    const values = map.rows.flatMap((r) => r.hours.map((c) => valueOf(c, measure))).filter((v): v is number => v !== null)
    if (values.length === 0) return 1
    const sorted = values.map(Math.abs).sort((a, b) => a - b)
    return Math.max(measure === 'price' ? 1 : measure === 'dollars' ? 0.5 : 1, sorted[Math.floor(0.95 * (sorted.length - 1))])
  }, [map, measure])

  const colour = (c: HeatCell | null): string | undefined => {
    const v = valueOf(c, measure)
    if (v === null) return undefined
    const strength = Math.min(1, Math.abs(v) / bound)
    const pct = Math.round(10 + 72 * strength)
    if (measure === 'fills') return `color-mix(in srgb, var(--accent) ${pct}%, transparent)`
    if (Math.abs(v) < (measure === 'price' ? 0.5 : 0.005)) return 'color-mix(in srgb, var(--muted) 14%, transparent)'
    return `color-mix(in srgb, var(${v > 0 ? '--red' : '--green'}) ${pct}%, transparent)`
  }

  const worst = useMemo(() => {
    let best: { row: HeatRow; hour: number; cell: HeatCell } | null = null
    for (const row of map.rows) {
      row.hours.forEach((cell, hour) => {
        if (cell && cell.fills >= 3 && (!best || cell.costUsd > best.cell.costUsd)) best = { row, hour, cell }
      })
    }
    return best as { row: HeatRow; hour: number; cell: HeatCell } | null
  }, [map])

  const hourWorst = useMemo(() => {
    let best: { hour: number; cell: HeatCell } | null = null
    map.hours.forEach((cell, hour) => {
      if (cell && cell.fills >= 5 && cell.bps !== null && (!best || (cell.bps as number) > (best.cell.bps as number))) {
        best = { hour, cell }
      }
    })
    return best as { hour: number; cell: HeatCell } | null
  }, [map])

  const label = (c: HeatCell | null): string => {
    const v = valueOf(c, measure)
    if (v === null) return ''
    if (measure === 'fills') return String(v)
    if (measure === 'dollars') return Math.abs(v) < 0.005 ? '0' : `${v < 0 ? '−' : ''}${Math.abs(v) >= 100 ? Math.round(Math.abs(v)) : Math.abs(v).toFixed(Math.abs(v) >= 10 ? 0 : 1)}`
    return Math.abs(v) < 0.5 ? '0' : `${v < 0 ? '−' : ''}${(Math.abs(v) / 100).toFixed(Math.abs(v) >= 100 ? 1 : 2).replace(/^0/, '')}`
  }

  const cellBtn = (row: string, hour: number | null, cell: HeatCell | null) => (
    <div
      key={hour ?? 'total'}
      className={`grid h-8 min-w-0 place-items-center rounded-[5px] font-mono text-[9.5px] leading-none ${
        cell && cell.fills > 0 ? 'text-text' : 'text-faint'
      } ${hover && hover.row === row && hover.hour === hour ? 'ring-1 ring-text' : ''}`}
      style={{ background: colour(cell) ?? 'color-mix(in srgb, var(--hair) 50%, transparent)' }}
      onPointerEnter={() => cell && cell.fills > 0 && setHover({ row, hour, cell })}
      onPointerLeave={() => setHover(null)}
    >
      {label(cell)}
    </div>
  )

  const unit = measure === 'price' ? 'Cells: % worse, or better (−); .04 = 0.04%' : measure === 'dollars' ? 'Cells: dollars lost (−: saved)' : 'Cells: number of fills'

  return (
    <>
      <TabBar>
        <TabControl label="Rows">
          <Segmented size="sm" value={rowsBy} onChange={setRowsBy} options={ROWS} ariaLabel="Rows" />
        </TabControl>
        <TabControl label="Colour by">
          <Segmented size="sm" value={measure} onChange={setMeasure} options={MEASURES} ariaLabel="Colour by" />
        </TabControl>
        <TabControl label="Measure against">
          <BasisSwitch value={basis} onChange={onBasis} />
        </TabControl>
      </TabBar>

      {fills.length === 0 ? (
        <NoFillList />
      ) : (
        <>
          <MeasuredNote fills={fills} basis={basis} onBasis={onBasis} />
          <InsightCard
            icon={Grid3x3}
            title={rowsBy === 'coin' ? 'Coins by hour of day' : 'Days of the week by hour'}
            subtitle={`UTC hour the alert reached us · ${unit} · against ${BASIS_WORDS[basis]}`}
          >
            {(worst || hourWorst) && (
              <ul className="mb-3 flex flex-col gap-1 text-[12.5px] leading-relaxed text-muted">
                {worst && worst.cell.costUsd > 0.005 && (
                  <li>
                    <b className="text-text">Costliest slot:</b> {worst.row.label} at {hh(worst.hour)}:00 UTC,{' '}
                    {fmtUsdShort(worst.cell.costUsd)} on {worst.cell.fills} fills (
                    <span className={TONE_TEXT[slipTone(worst.cell.bps)]}>{slipWords(worst.cell.bps)}</span>).
                  </li>
                )}
                {hourWorst && hourWorst.cell.bps !== null && hourWorst.cell.bps > 0.5 && (
                  <li>
                    <b className="text-text">Worst hour overall:</b> {hh(hourWorst.hour)}:00 UTC,{' '}
                    {fmtPctOfBps(hourWorst.cell.bps)} worse on {hourWorst.cell.fills} fills.
                  </li>
                )}
              </ul>
            )}

            <div className="relative -mx-1 overflow-x-auto px-1 pb-1">
              <div
                className="grid min-w-[760px] gap-[3px]"
                style={{ gridTemplateColumns: 'minmax(96px, 128px) repeat(24, minmax(24px, 1fr)) 64px' }}
                onPointerLeave={() => setHover(null)}
              >
                <div className="sticky left-0 z-[1] bg-surface" />
                {HOURS.map((h) => (
                  <div key={h} className="pb-1 text-center font-mono text-[9.5px] text-muted" data-axis="">
                    {hh(h)}
                  </div>
                ))}
                <div className="pb-1 text-center font-mono text-[9.5px] text-muted" data-axis="">
                  All day
                </div>

                <div className="sticky left-0 z-[1] flex items-center truncate bg-surface pr-2 text-[12px] font-bold">All</div>
                {map.hours.map((c, h) => cellBtn('All', h, c))}
                {cellBtn('All', null, map.total)}

                {map.rows.map((row) => (
                  <RowCells key={row.key} row={row} rowsBy={rowsBy} onPickCoin={onPickCoin} cell={cellBtn} />
                ))}
              </div>
            </div>

            <div className="mt-3 flex min-h-[44px] flex-wrap items-center justify-between gap-3 text-[12px] text-muted">
              {hover ? (
                <div>
                  <b className="text-text">
                    {hover.row}
                    {hover.hour === null ? ', all day' : `, ${hh(hover.hour)}:00–${hh(hover.hour)}:59 UTC`}
                  </b>
                  {' · '}
                  {hover.cell.fills} {hover.cell.fills === 1 ? 'fill' : 'fills'} · {fmtNotional(hover.cell.notional)} traded ·{' '}
                  <span className={TONE_TEXT[slipTone(hover.cell.bps)]}>{slipWords(hover.cell.bps)}</span> ·{' '}
                  {hover.cell.costUsd < 0 ? 'saved' : 'cost'} {fmtUsdShort(hover.cell.costUsd)}
                </div>
              ) : (
                <div>
                  Point at a square for its figures.{rowsBy === 'coin' && ' Click a coin’s name to narrow the whole page to it.'}
                </div>
              )}
              <Legend measure={measure} />
            </div>
            {map.rows.length === 0 && <EmptyNote>No fills in this view.</EmptyNote>}
          </InsightCard>
        </>
      )}
    </>
  )
}

function RowCells({
  row,
  rowsBy,
  onPickCoin,
  cell,
}: {
  row: HeatRow
  rowsBy: HeatRows
  onPickCoin: (coin: string) => void
  cell: (row: string, hour: number | null, c: HeatCell | null) => ReactNode
}) {
  return (
    <>
      {rowsBy === 'coin' && row.coin ? (
        <button
          type="button"
          onClick={() => onPickCoin(row.coin as string)}
          title={`Show only ${row.label}`}
          className="sticky left-0 z-[1] flex min-w-0 items-center truncate bg-surface pr-2 text-left text-[12px] font-semibold text-text hover:text-accent hover:underline"
        >
          {row.label}
        </button>
      ) : (
        <div className="sticky left-0 z-[1] flex min-w-0 items-center truncate bg-surface pr-2 text-[12px] font-semibold">{row.label}</div>
      )}
      {row.hours.map((c, h) => cell(row.label, h, c))}
      {cell(row.label, null, row.total)}
    </>
  )
}

function Legend({ measure }: { measure: Measure }) {
  if (measure === 'fills') {
    return (
      <span className="inline-flex items-center gap-2">
        Few
        <span className="h-2.5 w-24 rounded-pill" style={{ background: 'linear-gradient(90deg, color-mix(in srgb, var(--accent) 10%, transparent), var(--accent))' }} />
        Many
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-2">
      Better
      <span
        className="h-2.5 w-28 rounded-pill"
        style={{ background: 'linear-gradient(90deg, var(--green), color-mix(in srgb, var(--muted) 20%, transparent), var(--red))' }}
      />
      Worse
    </span>
  )
}
