import { useId, useMemo, useState } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CircleSlash,
  Coins,
  Crown,
  FlaskConical,
  Gem,
  Users,
  type LucideIcon,
} from 'lucide-react'
import {
  ActiveFilters,
  DateRangeCalendar,
  FilterGroup,
  FilterPanel,
  FilterSelect,
  Segmented,
  type ActiveFilterItem,
  type FilterSelectOption,
  type SegmentedOption,
} from '../../ui/filters'
import AutoCarousel from '../../ui/AutoCarousel'
import NotTradingTag from '../../ui/NotTradingTag'
import { useApiData } from '../../../hooks/useApiData'
import { getCoinTradingStatus } from '../../../services/admin'
import { notTradingInfo, onlyFeedsNote, type CoinTrading } from '../../../lib/coinTrading'
import { EXCHANGE_META } from '../../exchanges/meta'
import {
  MONTH_DATE_PRESETS,
  dateRangeLabel,
  rangeFor,
  utcToday,
  type DatePreset,
} from '../../../lib/dateRange'
import { rangeDays } from '../../../lib/rangeCalendar'
import { displaySymbol } from '../../../lib/chart'
import { fmtMediumDate, fmtSignedMoney } from '../../../lib/format'
import {
  coinOptions,
  dayResults,
  exchangeCounts,
  filterStrategyTrades,
  ownerCounts,
  sideCounts,
  type OwnerFilter,
  type SideFilter,
} from '../../../lib/strategyFilters'
import { tradePnl, type StrategyTrade } from '../../../lib/strategyStats'
import type { StrategyFilterState } from '../../../hooks/useStrategyFilters'
import type { ExchangeKind } from '../../../types/exchanges'

/** One full-width line of a tab's panel. */
const ROW = 'flex w-full flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-7 sm:gap-y-3.5'

const COIN_BASE =
  'inline-flex min-h-8 items-center gap-1.5 rounded-pill border px-3 text-[12px] whitespace-nowrap cursor-pointer transition-all duration-200 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-accent'
const COIN_ON = `${COIN_BASE} border-accent bg-accent text-on-accent font-bold shadow-[0_2px_10px_-4px_var(--accent)]`
const COIN_OFF = `${COIN_BASE} border-border bg-surface2 text-muted font-semibold hover:border-accent-line hover:text-text`
const COUNT = 'font-mono text-[10.5px] opacity-75'
const HINT = 'text-[11.5px] text-faint'

const ROLE_GROUP: Record<string, string> = {
  master: 'Master',
  user: 'Customers',
  tester: 'Testers',
  submaster: 'Sub-master',
}

const exchangeLabel = (kind: string) =>
  kind in EXCHANGE_META ? EXCHANGE_META[kind as ExchangeKind].label : kind

type FilterTab = 'coins' | 'trades' | 'dates'

/**
 * Every filter the strategy pages apply — coins (any number), exchange,
 * long / short, whose accounts, dates — in THREE TABS (2026-12-08, the user:
 * "filters should have tabs so it is not all shown at once"): Coins (a
 * sliding row), Side & accounts, Dates (presets plus a calendar you click a
 * first and a last day on, each day dotted green / red by its result). Each
 * tab button says what it is set to, and the active-filter chips under the
 * panel list everything picked on every tab, so nothing narrows the page out
 * of sight. Lives OUTSIDE the re-keyed region so a control never remounts
 * under the pointer; the cards below re-key on the filters.
 */
export default function StrategyFilterBar({
  trades,
  filters: f,
  summary,
}: {
  /** Every closed trade of the strategy, before any filter. */
  trades: StrategyTrade[]
  filters: StrategyFilterState
  summary: string
}) {
  const [tab, setTab] = useState<FilterTab>('coins')
  const baseId = useId()

  const coins = coinOptions(trades, f)
  // Which coins take no new trade now, for anyone (2026-12-21), on the
  // exchange the bar is narrowed to. Marks the chips and lists them below.
  const status = useApiData(() => getCoinTradingStatus({ exchange: f.exchange }), [f.exchange]).data
  const verdictOf = (key: string): CoinTrading | null =>
    status ? (status.coins[key] ?? { trading: false, state: 'not_added', only_feeds: null, killed_reason: null, venues: [] }) : null
  const flagged = coins.filter((c) => {
    const v = verdictOf(c.key)
    return notTradingInfo(v) !== null || onlyFeedsNote(v) !== null
  })
  const venues = exchangeCounts(trades, f)
  const owners = ownerCounts(trades, f)
  const sides = sideCounts(trades, f)
  const hasSides = trades.some((t) => t.side === 'LONG' || t.side === 'SHORT')
  const sideOptions: SegmentedOption<SideFilter>[] = [
    { value: 'all', label: 'Both', count: sides.all, tone: 'neutral' },
    { value: 'long', label: 'Long', count: sides.long, tone: 'green', icon: ArrowUpRight },
    { value: 'short', label: 'Short', count: sides.short, tone: 'red', icon: ArrowDownRight },
  ]
  const hasTesters = trades.some((t) => t.owner_role === 'tester')
  const hasCustomers = trades.some((t) => t.owner_role === 'user')
  const hasSubmaster = trades.some((t) => t.owner_role === 'submaster')

  const exchangeOptions: SegmentedOption[] = [
    { value: 'all', label: 'All', tone: 'neutral' },
    ...[...venues.entries()].map(([v, count]) => ({ value: v, label: exchangeLabel(v), count })),
  ]

  const groupOptions: SegmentedOption[] = [
    { value: 'all', label: 'All accounts', count: owners.all, tone: 'neutral' },
    { value: 'master', label: 'Master', count: owners.master, icon: Crown },
    ...(hasCustomers ? [{ value: 'customers', label: 'Customers', count: owners.customers, icon: Users }] : []),
    ...(hasTesters ? [{ value: 'testers', label: 'Testers', count: owners.testers, icon: FlaskConical }] : []),
    ...(hasSubmaster ? [{ value: 'submaster', label: 'Sub-master', count: owners.submaster, icon: Gem }] : []),
  ]
  const person = f.owner.startsWith('u:') ? f.owner : 'any'
  const personOptions: FilterSelectOption[] = [
    { value: 'any', label: 'One account…' },
    ...owners.people.map((p) => ({
      value: p.value,
      label: p.label,
      count: p.count,
      group: ROLE_GROUP[p.role ?? ''] ?? 'Other',
    })),
  ]
  const personName = owners.people.find((p) => p.value === f.owner)?.label
  const ownerLabel = f.owner.startsWith('u:')
    ? (personName ?? 'One account')
    : (groupOptions.find((o) => o.value === f.owner)?.label ?? 'All accounts')

  // ---- dates: the picker's dots, its bounds, and what the range holds
  const { byDay, firstDay } = useMemo(
    () => dayResults(trades, f),
    // f is rebuilt on every URL change; these are the values it filters on
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trades, f.coins.join(','), f.exchange, f.side, f.owner],
  )
  const today = utcToday()
  const range = rangeFor(f.date, { from: f.from, to: f.to })
  const inView = filterStrategyTrades(trades, f)
  const viewPnl = inView.reduce((s, t) => s + tradePnl(t), 0)
  const shownFrom = range.from || firstDay
  const shownTo = range.to || today
  const pickPreset = (next: DatePreset) => {
    if (next === f.date) return
    if (next === 'custom') f.setDate({ preset: next, ...rangeFor(f.date, { from: f.from, to: f.to }) })
    else f.setDate({ preset: next, from: '', to: '' })
  }

  // ---- the chips under the panel: everything picked, on every tab
  const chips: ActiveFilterItem[] = []
  for (const c of f.coins) {
    chips.push({ key: `coin-${c}`, label: displaySymbol(c), onRemove: () => f.resetCoin(c) })
  }
  if (f.exchange !== 'all') {
    chips.push({ key: 'exchange', label: exchangeLabel(f.exchange), onRemove: f.resetExchange })
  }
  if (f.side !== 'all') {
    chips.push({ key: 'side', label: f.side === 'long' ? 'Longs only' : 'Shorts only', onRemove: f.resetSide })
  }
  if (f.owner !== 'all') {
    chips.push({ key: 'owner', label: f.owner.startsWith('u:') ? ownerLabel : `${ownerLabel} only`, onRemove: f.resetOwner })
  }
  if (f.date !== 'all') {
    chips.push({ key: 'date', label: dateRangeLabel(f.date, f.from, f.to), onRemove: f.resetDate })
  }

  // ---- the three tab buttons, each saying what it is set to
  const coinValue =
    f.coins.length === 0
      ? 'All coins'
      : f.coins.length <= 2
        ? f.coins.map(displaySymbol).join(', ')
        : `${f.coins.length} coins`
  const tradeParts = [
    f.side === 'long' ? 'Longs' : f.side === 'short' ? 'Shorts' : null,
    f.exchange !== 'all' ? exchangeLabel(f.exchange) : null,
    f.owner !== 'all' ? ownerLabel : null,
  ].filter(Boolean)
  const tabs: { key: FilterTab; title: string; short: string; value: string; Icon: LucideIcon; active: number }[] = [
    { key: 'coins', title: 'Coins', short: 'Coins', value: coinValue, Icon: Coins, active: f.coins.length },
    {
      key: 'trades',
      title: 'Side & accounts',
      short: 'Side & who',
      value: tradeParts.length ? tradeParts.join(' · ') : 'Both sides · all accounts',
      Icon: Users,
      active: tradeParts.length,
    },
    {
      key: 'dates',
      title: 'Dates (UTC)',
      short: 'Dates',
      value: dateRangeLabel(f.date, f.from, f.to),
      Icon: CalendarDays,
      active: f.date !== 'all' ? 1 : 0,
    },
  ]

  return (
    <div className="mb-4 flex flex-col gap-3" data-aos="fade-up">
      <FilterPanel activeCount={chips.length} onClearAll={f.clear} summary={summary}>
        <div className="flex w-full min-w-0 flex-col gap-4">
          <div
            role="tablist"
            aria-label="Filter groups"
            className="grid grid-cols-3 gap-1 rounded-[12px] border border-hair bg-surface2 p-1"
          >
            {tabs.map((t) => {
              const on = t.key === tab
              return (
                <button
                  key={t.key}
                  id={`${baseId}-tab-${t.key}`}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls={`${baseId}-panel-${t.key}`}
                  onClick={() => setTab(t.key)}
                  className={`flex min-w-0 items-center gap-2.5 rounded-btn border px-3 py-2 text-left transition-colors duration-150 max-[560px]:flex-col max-[560px]:items-start max-[560px]:gap-1 max-[560px]:px-2 ${
                    on
                      ? 'border-accent-line bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.16)]'
                      : 'border-transparent hover:bg-surface'
                  }`}
                >
                  <span
                    className={`grid h-7 w-7 flex-none place-items-center rounded-[8px] border max-[560px]:hidden ${
                      on ? 'border-accent-line bg-accent-soft text-accent' : 'border-border text-muted'
                    }`}
                  >
                    <t.Icon size={14} aria-hidden="true" />
                  </span>
                  <span className="flex min-w-0 max-w-full flex-col gap-0.5">
                    <span
                      className={`flex items-center gap-1.5 text-[12.5px] font-bold ${on ? 'text-text' : 'text-muted'}`}
                    >
                      <span className="truncate max-[560px]:hidden">{t.title}</span>
                      <span className="hidden truncate max-[560px]:inline">{t.short}</span>
                      {t.active > 0 && (
                        <span
                          className="h-[7px] w-[7px] flex-none rounded-full bg-accent"
                          aria-label="filter set"
                        />
                      )}
                    </span>
                    <span
                      className={`truncate text-[11.5px] ${t.active > 0 ? 'font-semibold text-accent' : 'text-faint'}`}
                    >
                      {t.value}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>

          <div
            key={tab}
            id={`${baseId}-panel-${tab}`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-${tab}`}
            className="flex min-w-0 flex-col gap-3 animate-[fadeup_0.25s_ease-out]"
          >
            {tab === 'coins' && (
              <>
                {/* "All coins" rides first in the strip, so a phone shows more coins. */}
                <div className="min-w-0">
                  <div className="min-w-0">
                    <AutoCarousel label="Coins" auto={false}>
                      <button
                        type="button"
                        aria-pressed={f.coins.length === 0}
                        className={f.coins.length === 0 ? COIN_ON : COIN_OFF}
                        onClick={() => f.setCoins([])}
                      >
                        All coins
                      </button>
                      {coins.map((c) => {
                        const on = f.coins.includes(c.key)
                        const stop = notTradingInfo(verdictOf(c.key))
                        return (
                          <button
                            type="button"
                            key={c.key}
                            aria-pressed={on}
                            className={`${on ? COIN_ON : COIN_OFF}${!on && c.count === 0 ? ' opacity-50' : ''}`}
                            onClick={() => f.toggleCoin(c.key)}
                            title={`${stop ? `Not trading: ${stop.sentence}\n` : ''}${on ? `Remove ${c.label}` : `Add ${c.label}`}`}
                          >
                            {stop && <CircleSlash size={12} className="-mr-0.5 flex-none text-red" aria-label="Not trading" />}
                            <span
                              className="h-[9px] w-[9px] flex-none rounded-[3px] transition-transform duration-200"
                              style={{ background: on ? 'currentColor' : c.color }}
                            />
                            {c.label}
                            <span className={COUNT}>{c.count.toLocaleString()}</span>
                          </button>
                        )
                      })}
                    </AutoCarousel>
                  </div>
                </div>
                <p className={HINT}>
                  Pick one coin or several; click a coin again to remove it. The number is how many
                  trades it has with your other filters.
                </p>
                {/* Coins that take no new trade now (or only for some accounts). */}
                {flagged.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-hair pt-3">
                    <span className="text-[11.5px] font-semibold text-muted">Right now:</span>
                    {flagged.map((c) => (
                      <span key={c.key} className="inline-flex items-center gap-1.5">
                        <span className="font-mono text-[11.5px] font-extrabold text-text">{c.label}</span>
                        <NotTradingTag verdict={verdictOf(c.key)} showOnly />
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}

            {tab === 'trades' && (
              <div className={ROW}>
                {hasSides && (
                  <FilterGroup label="Side">
                    <Segmented<SideFilter>
                      size="sm"
                      value={f.side}
                      onChange={f.setSide}
                      options={sideOptions}
                      ariaLabel="Long or short"
                    />
                  </FilterGroup>
                )}
                {venues.size > 1 && (
                  <FilterGroup label="Exchange">
                    <Segmented
                      size="sm"
                      value={f.exchange}
                      onChange={f.setExchange}
                      options={exchangeOptions}
                      ariaLabel="Exchange"
                    />
                  </FilterGroup>
                )}
                <FilterGroup label="Accounts">
                  <Segmented
                    size="sm"
                    value={f.owner.startsWith('u:') ? '' : f.owner}
                    onChange={(v) => f.setOwner(v as OwnerFilter)}
                    options={groupOptions}
                    ariaLabel="Whose trades"
                  />
                  {owners.people.length > 1 && (
                    <FilterSelect
                      value={person}
                      onChange={(v) => f.setOwner(v === 'any' ? 'all' : (v as OwnerFilter))}
                      options={personOptions}
                      ariaLabel="One account"
                    />
                  )}
                </FilterGroup>
              </div>
            )}

            {tab === 'dates' && (
              <>
                <Segmented
                  size="sm"
                  value={f.date}
                  onChange={pickPreset}
                  options={MONTH_DATE_PRESETS}
                  ariaLabel="Date range"
                />

                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-row border border-hair bg-surface2 px-3.5 py-2.5">
                  <span className="text-[13px] font-bold text-text">
                    {f.date === 'custom' && !range.from && !range.to
                      ? 'Pick the first and the last day below'
                      : shownFrom
                        ? `${fmtMediumDate(shownFrom)} – ${fmtMediumDate(shownTo)}`
                        : dateRangeLabel(f.date, f.from, f.to)}
                  </span>
                  {shownFrom && (
                    <span className="text-[12px] text-muted">
                      {rangeDays(shownFrom, shownTo).toLocaleString()} days ·{' '}
                      {inView.length.toLocaleString()} trades ·{' '}
                      <b className={viewPnl >= 0 ? 'text-green' : 'text-red'}>{fmtSignedMoney(viewPnl)}</b>{' '}
                      after fees
                    </span>
                  )}
                </div>

                <DateRangeCalendar
                  from={range.from}
                  to={range.to}
                  onPick={(r) => f.setDate({ preset: 'custom', ...r })}
                  marks={byDay}
                  min={firstDay}
                  max={today}
                />
              </>
            )}
          </div>
        </div>
      </FilterPanel>

      {chips.length > 0 && <ActiveFilters items={chips} onClearAll={f.clear} />}
    </div>
  )
}
