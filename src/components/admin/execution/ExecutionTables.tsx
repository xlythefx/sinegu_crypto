import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowUpRight, Coins, ListOrdered, Scale } from 'lucide-react'
import { InsightCard, EmptyNote } from '../insights/parts'
import { EXCHANGE_META } from '../../exchanges/meta'
import { displaySymbol } from '../../../lib/chart'
import { fmtDateTimeUtc } from '../../../lib/format'
import { TONE_TEXT, fmtBps, fmtCost, fmtMs, fmtNotional, fmtStepPrice, signalLogLink, slipTone } from '../../../lib/execution'
import type { ExecutionCoin, ExecutionPlace, ExecutionRole, ExecutionSize, ExecutionWorst } from '../../../types/execution'
import type { ExchangeKind } from '../../../types/exchanges'

const TH = 'py-2.5 px-3 text-left text-[10.5px] font-bold uppercase tracking-[0.3px] text-muted whitespace-nowrap'
const TD = 'py-2.5 px-3 align-middle'
const NUM = `${TD} text-right font-mono whitespace-nowrap`
const ROW = 'border-t border-hair'

const venue = (kind: string) => (kind in EXCHANGE_META ? EXCHANGE_META[kind as ExchangeKind].label : kind)

function Bps({ value }: { value: number | null }) {
  return <span className={TONE_TEXT[slipTone(value)]}>{fmtBps(value)}</span>
}

function Head({ cols }: { cols: { label: string; right?: boolean }[] }) {
  return (
    <thead>
      <tr>
        {cols.map((c) => (
          <th key={c.label} className={`${TH} ${c.right ? 'text-right' : ''}`}>
            {c.label}
          </th>
        ))}
      </tr>
    </thead>
  )
}

/** A table that scrolls sideways on a phone instead of squashing. */
function Scroll({ min, children }: { min: number; children: ReactNode }) {
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full border-collapse text-[12.5px]" style={{ minWidth: min }}>
        {children}
      </table>
    </div>
  )
}

function Note({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-[12px] leading-relaxed text-muted">{children}</p>
}

/** Every coin traded in the view, the costliest first. */
export function CoinTable({ rows }: { rows: ExecutionCoin[] }) {
  return (
    <InsightCard icon={Coins} title="By coin" subtitle="Costliest first">
      {rows.length === 0 ? (
        <EmptyNote>No fills in this view.</EmptyNote>
      ) : (
        <>
          <Scroll min={1040}>
            <Head
              cols={[
                { label: 'Coin' },
                { label: 'Signals', right: true },
                { label: 'Fills', right: true },
                { label: 'Size traded', right: true },
                { label: 'First fill', right: true },
                { label: 'Vs signal', right: true },
                { label: 'Moved before', right: true },
                { label: 'Vs market', right: true },
                { label: 'Spread', right: true },
                { label: 'Customers vs master', right: true },
                { label: 'Cost', right: true },
              ]}
            />
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.exchange}-${r.coin}`} className={ROW}>
                  <td className={TD}>
                    <div className="font-mono font-bold">{displaySymbol(r.coin)}</div>
                    <div className="text-[11px] text-muted">{venue(r.exchange)}</div>
                  </td>
                  <td className={NUM}>{r.signals}</td>
                  <td className={NUM}>{r.fills}</td>
                  <td className={NUM}>{fmtNotional(r.notional_usd)}</td>
                  <td className={NUM}>{fmtMs(r.first_fill_ms)}</td>
                  <td className={`${NUM} font-bold`}>
                    <Bps value={r.slip_signal_bps} />
                  </td>
                  <td className={NUM}>
                    <Bps value={r.move_before_bps} />
                  </td>
                  <td className={NUM}>
                    <Bps value={r.slip_arrival_bps} />
                  </td>
                  <td className={NUM}>{r.spread_bps === null ? '—' : `${r.spread_bps.toFixed(1)} bp`}</td>
                  <td className={NUM}>
                    <Bps value={r.customers_gap_bps} />
                  </td>
                  <td className={NUM}>{fmtCost(r.cost_signal_usd)}</td>
                </tr>
              ))}
            </tbody>
          </Scroll>
          <Note>
            <b className="text-text">Vs signal</b>: the price filled against the price in the alert.{' '}
            <b className="text-text">Moved before</b>: how far the market had already gone when the alert reached us.{' '}
            <b className="text-text">Vs market</b>: our own part, from the price on arrival. A plus is worse for us.
          </Note>
        </>
      )}
    </InsightCard>
  )
}

/** Does going later in the queue cost more? One row per place. */
export function PlaceTable({ rows }: { rows: ExecutionPlace[] }) {
  return (
    <InsightCard icon={ListOrdered} title="By place in line" subtitle="1st = the first account to fill, on signals several accounts traded">
      {rows.length === 0 ? (
        <EmptyNote>No fills in this view.</EmptyNote>
      ) : (
        <Scroll min={520}>
          <Head
            cols={[
              { label: 'Place' },
              { label: 'Fills', right: true },
              { label: 'First fill', right: true },
              { label: 'Vs signal', right: true },
              { label: 'Vs market', right: true },
              { label: 'Vs master', right: true },
            ]}
          />
          <tbody>
            {rows.map((r) => (
              <tr key={r.place} className={ROW}>
                <td className={`${TD} font-semibold`}>{r.label}</td>
                <td className={NUM}>{r.fills}</td>
                <td className={NUM}>{fmtMs(r.first_fill_ms)}</td>
                <td className={`${NUM} font-bold`}>
                  <Bps value={r.slip_signal_bps} />
                </td>
                <td className={NUM}>
                  <Bps value={r.slip_arrival_bps} />
                </td>
                <td className={NUM}>
                  <Bps value={r.customers_gap_bps} />
                </td>
              </tr>
            ))}
          </tbody>
        </Scroll>
      )}
    </InsightCard>
  )
}

/** Do bigger orders move the price more? One row per size band. */
export function SizeTable({ rows }: { rows: ExecutionSize[] }) {
  return (
    <InsightCard icon={Scale} title="By order size" subtitle="Size of one account's fill on one signal">
      {rows.length === 0 ? (
        <EmptyNote>No fills in this view.</EmptyNote>
      ) : (
        <Scroll min={560}>
          <Head
            cols={[
              { label: 'Size' },
              { label: 'Fills', right: true },
              { label: 'Traded', right: true },
              { label: 'First fill', right: true },
              { label: 'Vs signal', right: true },
              { label: 'Vs market', right: true },
              { label: 'Vs master', right: true },
            ]}
          />
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className={ROW}>
                <td className={`${TD} whitespace-nowrap font-semibold`}>{r.label}</td>
                <td className={NUM}>{r.fills}</td>
                <td className={NUM}>{fmtNotional(r.notional_usd)}</td>
                <td className={NUM}>{fmtMs(r.first_fill_ms)}</td>
                <td className={`${NUM} font-bold`}>
                  <Bps value={r.slip_signal_bps} />
                </td>
                <td className={NUM}>
                  <Bps value={r.slip_arrival_bps} />
                </td>
                <td className={NUM}>
                  <Bps value={r.customers_gap_bps} />
                </td>
              </tr>
            ))}
          </tbody>
        </Scroll>
      )}
    </InsightCard>
  )
}

const ROLE_LABEL: Record<ExecutionRole, string> = {
  master: 'Master',
  customer: 'Customer',
  submaster: 'Sub-master',
  staff: 'Staff',
}

/** 1 → "1st", 3 → "3rd". */
const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`

const ACTION_LABEL: Record<string, string> = {
  BUY: 'Long entry',
  SELL: 'Short entry',
  EXIT_LONG: 'Long exit',
  EXIT_SHORT: 'Short exit',
}

/** The fills that cost the most against the signal, each opening its signal in the Signal Log. */
export function WorstFills({ rows }: { rows: ExecutionWorst[] }) {
  return (
    <InsightCard icon={AlertTriangle} title="Costliest fills" subtitle="Against the signal's price, in dollars">
      {rows.length === 0 ? (
        <EmptyNote>No fill cost anything in this view.</EmptyNote>
      ) : (
        <Scroll min={880}>
          <Head
            cols={[
              { label: 'When (UTC)' },
              { label: 'Signal' },
              { label: 'Account' },
              { label: 'Size', right: true },
              { label: 'First fill', right: true },
              { label: 'Vs signal', right: true },
              { label: 'Vs market', right: true },
              { label: 'Vs master', right: true },
              { label: 'Cost', right: true },
              { label: '' },
            ]}
          />
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.trade_log_id}-${r.uni_id}`} className={ROW}>
                <td className={`${TD} whitespace-nowrap font-mono text-[12px]`}>{r.at ? fmtDateTimeUtc(r.at) : '—'}</td>
                <td className={TD}>
                  <div className="whitespace-nowrap font-mono font-bold">{displaySymbol(r.coin)}</div>
                  <div className="whitespace-nowrap text-[11px] text-muted">
                    {ACTION_LABEL[r.action] ?? r.action} · {venue(r.exchange)}
                  </div>
                </td>
                <td className={TD}>
                  <div className="max-w-[180px] truncate font-semibold">{r.account}</div>
                  <div className="whitespace-nowrap text-[11px] text-muted">
                    {ROLE_LABEL[r.role]}
                    {r.place !== null && ` · ${ordinal(r.place)} in line`}
                  </div>
                </td>
                <td className={NUM}>
                  <div>{fmtNotional(r.notional_usd)}</div>
                  <div className="text-[11px] text-muted">at {fmtStepPrice(r.price)}</div>
                </td>
                <td className={NUM}>{fmtMs(r.first_fill_ms)}</td>
                <td className={`${NUM} font-bold`}>
                  <Bps value={r.slip_signal_bps} />
                </td>
                <td className={NUM}>
                  <Bps value={r.slip_arrival_bps} />
                </td>
                <td className={NUM}>
                  <Bps value={r.gap_master_bps} />
                </td>
                <td className={`${NUM} text-red`}>{fmtCost(r.cost_signal_usd)}</td>
                <td className={`${TD} w-px text-right`}>
                  <Link
                    to={signalLogLink(r)}
                    title="Open this signal in the Signal Log"
                    aria-label={`Open the ${displaySymbol(r.coin)} signal in the Signal Log`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-btn text-accent hover:bg-accent-soft"
                  >
                    <ArrowUpRight size={16} />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </Scroll>
      )}
    </InsightCard>
  )
}
