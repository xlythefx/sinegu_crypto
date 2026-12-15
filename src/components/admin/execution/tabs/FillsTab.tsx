import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Download, Rows3 } from 'lucide-react'
import { InsightCard, EmptyNote } from '../../insights/parts'
import { FilterSelect, SearchField } from '../../../ui/filters'
import Pagination from '../../../ui/Pagination'
import { NoFillList, TabBar, TabControl } from './parts'
import { ROLE_COLOR, ROLE_LABEL } from './constants'
import { EXCHANGE_META } from '../../../exchanges/meta'
import { displaySymbol } from '../../../../lib/chart'
import { fmtDateTimeUtc } from '../../../../lib/format'
import { TONE_TEXT, fmtBps, fmtCost, fmtMs, fmtNotional, fmtStepPrice, fmtUsdShort, signalLogLink, slipTone } from '../../../../lib/execution'
import { FILL_SORTS, fillCost, searchFills, sortFills, type FillSort } from '../../../../lib/executionFills'
import { paginate } from '../../../../lib/paginate'
import { useIsMobile } from '../../../../hooks/useIsMobile'
import { downloadCsv, toCsv } from '../../../../lib/csv'
import type { ExecutionFill } from '../../../../types/execution'
import type { ExchangeKind } from '../../../../types/exchanges'

const TH = 'py-2.5 px-3 text-left text-[10.5px] font-bold uppercase tracking-[0.3px] text-muted whitespace-nowrap'
const TD = 'py-2.5 px-3 align-middle'
const NUM = `${TD} text-right font-mono whitespace-nowrap`
const BTN =
  'inline-flex h-9 items-center gap-1.5 rounded-btn border border-border bg-surface2 px-3 text-[12px] font-semibold text-muted transition-colors hover:border-accent hover:text-text'

const ACTION_LABEL: Record<string, string> = {
  BUY: 'Long entry',
  SELL: 'Short entry',
  EXIT_LONG: 'Long exit',
  EXIT_SHORT: 'Short exit',
}

const venue = (kind: string) => (kind in EXCHANGE_META ? EXCHANGE_META[kind as ExchangeKind].label : kind)
const ordinal = (n: number) =>
  `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`

function Bps({ value }: { value: number | null }) {
  return <span className={TONE_TEXT[slipTone(value)]}>{fmtBps(value)}</span>
}

/**
 * Every fill in view, one row per account per signal (2026-12-15): search by
 * account or coin, sort by when, cost, speed or size, page through them, and
 * download what is shown as a spreadsheet. Each row opens its signal in the
 * Signal Log.
 */
export default function FillsTab({ fills, from, to }: { fills: ExecutionFill[]; from: string; to: string }) {
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<FillSort>('newest')
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(25)
  // A phone gets one card per fill: the ten-column table would scroll sideways.
  const phone = useIsMobile(640)

  const list = useMemo(() => sortFills(searchFills(fills, query), sort, 'signal'), [fills, query, sort])
  const view = paginate(list, page, size)
  const total = list.reduce((s, f) => s + (fillCost(f, 'signal') ?? 0), 0)

  const download = () => {
    const rows = [
      ['When (UTC)', 'Exchange', 'Coin', 'Order', 'Account', 'Role', 'Place in line', 'Accounts on the signal', 'Size (USD)', 'Fill price', 'First fill (ms)', 'Vs alert (bp)', 'Vs market on arrival (bp)', 'Vs master (bp)', 'Cost vs alert (USD)', 'Cost vs arrival (USD)'],
      ...list.map((f) => [
        f.at ?? f.day,
        venue(f.exchange),
        f.coin,
        ACTION_LABEL[f.action] ?? f.action,
        f.account,
        ROLE_LABEL[f.role],
        f.place,
        f.line,
        f.notional_usd,
        f.price,
        f.first_fill_ms,
        f.slip_signal_bps,
        f.slip_arrival_bps,
        f.gap_master_bps,
        f.cost_signal_usd,
        f.cost_arrival_usd,
      ]),
    ]
    downloadCsv(`pixel-alpha-fills-${from}-to-${to}.csv`, toCsv(rows))
  }

  return (
    <>
      <TabBar>
        <SearchField
          value={query}
          onChange={(v) => {
            setQuery(v)
            setPage(1)
          }}
          placeholder="Account, coin, exchange or role"
          ariaLabel="Search fills"
          className="w-full sm:w-[300px]"
        />
        <TabControl label="Sort">
          <FilterSelect
            value={sort}
            onChange={(v) => {
              setSort(v)
              setPage(1)
            }}
            options={FILL_SORTS}
            ariaLabel="Sort fills"
          />
        </TabControl>
        <button type="button" className={`${BTN} sm:ml-auto`} onClick={download} disabled={list.length === 0}>
          <Download size={14} />
          Download CSV
        </button>
      </TabBar>

      {fills.length === 0 ? (
        <NoFillList />
      ) : (
        <InsightCard
          icon={Rows3}
          title="Every fill"
          subtitle={`${list.length.toLocaleString()} ${list.length === 1 ? 'fill' : 'fills'}${
            query ? ` matching “${query}”` : ''
          } · ${total >= 0 ? 'lost' : 'saved'} ${fmtUsdShort(total)} against the alert`}
        >
          {view.rows.length === 0 ? (
            <EmptyNote>No fill matches “{query}”.</EmptyNote>
          ) : phone ? (
            <ul key={`${query}|${sort}|${view.page}|${size}`} className="flex animate-[fadeup_0.35s_ease-out] flex-col gap-2.5">
              {view.rows.map((f) => (
                <FillCard key={`${f.trade_log_id}-${f.uni_id}`} f={f} />
              ))}
            </ul>
          ) : (
            <div key={`${query}|${sort}|${view.page}|${size}`} className="-mx-1 animate-[fadeup_0.35s_ease-out] overflow-x-auto px-1">
              <table className="w-full min-w-[1000px] border-collapse text-[12.5px]">
                <thead>
                  <tr>
                    <th className={TH}>When (UTC)</th>
                    <th className={TH}>Signal</th>
                    <th className={TH}>Account</th>
                    <th className={`${TH} text-right`}>Size</th>
                    <th className={`${TH} text-right`}>First fill</th>
                    <th className={`${TH} text-right`}>Vs alert</th>
                    <th className={`${TH} text-right`}>Vs market</th>
                    <th className={`${TH} text-right`}>Vs master</th>
                    <th className={`${TH} text-right`}>Cost</th>
                    <th className={TH} />
                  </tr>
                </thead>
                <tbody>
                  {view.rows.map((f) => {
                    const cost = fillCost(f, 'signal')
                    return (
                      <tr key={`${f.trade_log_id}-${f.uni_id}`} className="border-t border-hair">
                        <td className={`${TD} whitespace-nowrap font-mono text-[12px]`}>{f.at ? fmtDateTimeUtc(f.at) : f.day}</td>
                        <td className={TD}>
                          <div className="whitespace-nowrap font-mono font-bold">{displaySymbol(f.coin)}</div>
                          <div className="whitespace-nowrap text-[11px] text-muted">
                            {ACTION_LABEL[f.action] ?? f.action} · {venue(f.exchange)}
                          </div>
                        </td>
                        <td className={TD}>
                          <div className="flex max-w-[200px] items-center gap-1.5">
                            <span className="h-2 w-2 flex-none rounded-full" style={{ background: ROLE_COLOR[f.role] }} aria-hidden="true" />
                            <span className="truncate font-semibold">{f.account}</span>
                          </div>
                          <div className="whitespace-nowrap text-[11px] text-muted">
                            {ROLE_LABEL[f.role]}
                            {f.place !== null && f.line >= 2 && ` · ${ordinal(f.place)} of ${f.line}`}
                          </div>
                        </td>
                        <td className={NUM}>
                          <div>{fmtNotional(f.notional_usd)}</div>
                          <div className="text-[11px] text-muted">at {fmtStepPrice(f.price)}</div>
                        </td>
                        <td className={NUM}>{fmtMs(f.first_fill_ms)}</td>
                        <td className={`${NUM} font-bold`}>
                          <Bps value={f.slip_signal_bps} />
                        </td>
                        <td className={NUM}>
                          <Bps value={f.slip_arrival_bps} />
                        </td>
                        <td className={NUM}>
                          <Bps value={f.gap_master_bps} />
                        </td>
                        <td className={`${NUM} ${cost === null ? 'text-muted' : cost > 0.005 ? 'text-red' : cost < -0.005 ? 'text-green' : 'text-muted'}`}>
                          {fmtCost(cost)}
                        </td>
                        <td className={`${TD} w-px text-right`}>
                          <Link
                            to={signalLogLink(f)}
                            title="Open this signal in the Signal Log"
                            aria-label={`Open the ${displaySymbol(f.coin)} signal in the Signal Log`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-btn text-accent hover:bg-accent-soft"
                          >
                            <ArrowUpRight size={16} />
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Pagination
            {...view}
            onPage={setPage}
            size={size}
            onSize={(s) => {
              setSize(s)
              setPage(1)
            }}
            noun="fills"
          />
          <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
            One row per account per signal (several partial fills of one order are one row, at their average price).
            Cost is against the alert’s price, or the market on arrival when the alert carried no price. A plus is
            worse for us.
          </p>
        </InsightCard>
      )}
    </>
  )
}

/** One fill on a phone: the signal and account on top, four figures under. */
function FillCard({ f }: { f: ExecutionFill }) {
  const cost = fillCost(f, 'signal')
  const figure = (label: string, value: ReactNode) => (
    <div className="min-w-0">
      <div className="text-[10.5px] uppercase tracking-[0.3px] text-muted">{label}</div>
      <div className="font-mono text-[12.5px]">{value}</div>
    </div>
  )
  const costTone = cost === null ? 'text-muted' : cost > 0.005 ? 'text-red' : cost < -0.005 ? 'text-green' : 'text-muted'
  return (
    <li>
      <Link
        to={signalLogLink(f)}
        className="block rounded-row border border-border bg-surface2 px-3.5 py-3 transition-colors hover:border-accent"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono font-bold">{displaySymbol(f.coin)}</div>
            <div className="text-[11.5px] text-muted">
              {ACTION_LABEL[f.action] ?? f.action} · {venue(f.exchange)}
            </div>
          </div>
          <div className="flex-none text-right font-mono text-[11.5px] text-muted">{f.at ? fmtDateTimeUtc(f.at) : f.day}</div>
        </div>
        <div className="mt-2 flex items-center gap-1.5 text-[12.5px]">
          <span className="h-2 w-2 flex-none rounded-full" style={{ background: ROLE_COLOR[f.role] }} aria-hidden="true" />
          <span className="truncate font-semibold">{f.account}</span>
          <span className="flex-none text-[11.5px] text-muted">
            · {ROLE_LABEL[f.role]}
            {f.place !== null && f.line >= 2 && ` · ${ordinal(f.place)} of ${f.line}`}
          </span>
        </div>
        <div className="mt-2.5 grid grid-cols-4 gap-2 border-t border-hair pt-2.5">
          {figure('Size', fmtNotional(f.notional_usd))}
          {figure('Fill', fmtMs(f.first_fill_ms))}
          {figure('Vs alert', <Bps value={f.slip_signal_bps ?? f.slip_arrival_bps} />)}
          {figure('Cost', <span className={costTone}>{cost === null ? '—' : `${cost < 0 ? '−' : ''}$${Math.abs(cost).toFixed(2)}`}</span>)}
        </div>
      </Link>
    </li>
  )
}
