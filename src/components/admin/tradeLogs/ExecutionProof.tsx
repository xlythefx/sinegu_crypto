import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Crosshair } from 'lucide-react'
import {
  TONE_TEXT,
  executionSteps,
  fmtBps,
  fmtMs,
  fmtStepPrice,
  gapWords,
  slipTone,
} from '../../../lib/execution'
import type { TradeLogAccountFill, TradeLogExecution } from '../../../types/execution'

const STEP = 'flex min-w-0 flex-col gap-0.5'
const STEP_LABEL = 'text-[10.5px] font-semibold uppercase tracking-[0.07em] text-muted'
const STEP_VALUE = 'font-mono text-[12.5px] text-text'
const ARROW = 'hidden flex-none text-muted sm:block'

/**
 * The price block on an opened Signal Log row (2026-12-13): the price in the
 * alert, Binance's price when it reached us, the master's fill, and how fast
 * and how well every account filled. Read from Binance's fill receipts, so it
 * appears a few minutes after the signal.
 */
export default function ExecutionProof({
  execution,
  action,
  exchange,
  ticker,
}: {
  execution: TradeLogExecution
  action: string
  exchange: string
  ticker: string
}) {
  const steps = executionSteps(execution, action)
  if (!steps && execution.fills === 0) return null
  const link = `/admin/execution?${new URLSearchParams({ exchange, coin: ticker }).toString()}`

  return (
    <div className="rounded-[12px] border border-hair bg-surface2 p-3">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <p className={`flex items-center gap-1.5 ${STEP_LABEL}`}>
          <Crosshair size={12} aria-hidden="true" />
          Price
        </p>
        <Link
          to={link}
          className="inline-flex min-h-[32px] items-center gap-1 rounded-btn px-1.5 text-[12px] font-semibold text-accent hover:bg-accent-soft"
        >
          Execution quality
          <ArrowUpRight size={13} aria-hidden="true" />
        </Link>
      </div>

      {steps && (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-2">
          {steps.map((s, i) => (
            <Fragment key={s.label}>
              {i > 0 && <ArrowRight size={14} className={ARROW} aria-hidden="true" />}
              <div className={STEP}>
                <span className={STEP_LABEL}>{s.label}</span>
                <span className={STEP_VALUE}>
                  {fmtStepPrice(s.price)}
                  {s.bps !== null && <span className={`font-semibold ${TONE_TEXT[slipTone(s.bps)]}`}> · {fmtBps(s.bps)}</span>}
                </span>
              </div>
            </Fragment>
          ))}
        </div>
      )}

      {execution.fills > 0 ? (
        <p className="mt-2.5 text-[12px] leading-[1.55] text-muted">
          {execution.fills} {execution.fills === 1 ? 'account filled' : 'accounts filled'}
          {execution.firstFillMs !== null && <>, the first {fmtMs(execution.firstFillMs)} after the signal reached us</>}
          {execution.fills > 1 && execution.lastFillMs !== null && <>, the last after {fmtMs(execution.lastFillMs)}</>}.
          {execution.slipSignalBps !== null && (
            <>
              {' '}
              Together{' '}
              <span className={`font-semibold ${TONE_TEXT[slipTone(execution.slipSignalBps)]}`}>
                {fmtBps(execution.slipSignalBps)}
              </span>{' '}
              against the signal’s price
            </>
          )}
          {execution.customersGapBps !== null && (
            <>
              ; customers{' '}
              <span className={`font-semibold ${TONE_TEXT[slipTone(execution.customersGapBps)]}`}>
                {fmtBps(execution.customersGapBps)}
              </span>{' '}
              against the master
            </>
          )}
          {execution.slipSignalBps !== null || execution.customersGapBps !== null ? '.' : ''}
          {execution.arrival && (
            <> Spread on arrival {execution.arrival.spreadBps.toFixed(1)} bp.</>
          )}{' '}
          A plus is worse for us.
        </p>
      ) : (
        <p className="mt-2.5 text-[12px] leading-[1.55] text-muted">
          Binance’s fill receipts arrive a few minutes after the order; the fills are compared here once they do.
        </p>
      )}
    </div>
  )
}

/** One account's fill on its row: the average price, its place in line, and how it compares. */
export function AccountFillLine({ fill }: { fill: TradeLogAccountFill }) {
  const gap = gapWords(fill.gapMasterBps)
  return (
    <p className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[12px] text-muted">
      <span>Binance fill {fmtStepPrice(fill.price)}</span>
      {fill.place !== null && <span>#{fill.place} to fill</span>}
      {fill.firstFillMs !== null && <span>after {fmtMs(fill.firstFillMs)}</span>}
      {fill.slipSignalBps !== null && (
        <span className={`font-semibold ${TONE_TEXT[slipTone(fill.slipSignalBps)]}`}>{fmtBps(fill.slipSignalBps)} vs signal</span>
      )}
      {fill.slipArrivalBps !== null && (
        <span className={TONE_TEXT[slipTone(fill.slipArrivalBps)]}>{fmtBps(fill.slipArrivalBps)} vs market</span>
      )}
      {gap && <span className={`font-body ${TONE_TEXT[slipTone(fill.gapMasterBps)]}`}>{gap}</span>}
    </p>
  )
}
