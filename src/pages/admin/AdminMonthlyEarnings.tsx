import { useMemo, useRef } from 'react'
import { Navigate } from 'react-router-dom'
import { Crown, Download, Info, Users } from 'lucide-react'
import AdminLayout from '../../components/admin/AdminLayout'
import DataState from '../../components/dashboard/DataState'
import EarningsTable from '../../components/admin/monthly-earnings/EarningsTable'
import FeeBasisSwitch from '../../components/ui/FeeBasisSwitch'
import { STAGGER_REVEAL } from '../../components/admin/strategy-detail/stagger'
import {
  ActiveFilters,
  FilterGroup,
  FilterPanel,
  SearchField,
  Segmented,
  type ActiveFilterItem,
  type SegmentedOption,
} from '../../components/ui/filters'
import { EXCHANGE_META } from '../../components/exchanges/meta'
import { useApiData } from '../../hooks/useApiData'
import { useUrlFilters } from '../../hooks/useUrlFilters'
import { getMonthlyEarnings } from '../../services/admin'
import { ApiError } from '../../services/api'
import { earningsCsv, earningsWorkbook, showRow, type EarningsShow } from '../../lib/monthlyEarnings'
import { downloadXlsx } from '../../lib/xlsx'
import { downloadCsv, toCsv } from '../../lib/csv'
import { localIsoDate } from '../../lib/capture'
import { fmtMediumDate } from '../../lib/format'
import { useFeeBasis } from '../../context/FeeBasisContext'

const ROW = 'flex w-full flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-7 sm:gap-y-3.5'
const DOWNLOAD_BTN =
  'inline-flex min-h-[36px] items-center gap-2 rounded-btn border border-border bg-surface px-3.5 text-[12.5px] font-bold text-text transition-colors hover:border-accent-line hover:text-accent disabled:cursor-not-allowed disabled:opacity-50'
const DEFAULTS = { exchange: 'all', show: 'all', q: '' }
const EXCHANGES: SegmentedOption[] = [
  { value: 'all', label: 'All', tone: 'neutral' },
  ...(['binance', 'mexc', 'bybit'] as const).map((k) => ({ value: k, label: EXCHANGE_META[k].label })),
]
const SHOW: SegmentedOption<EarningsShow>[] = [
  { value: 'all', label: 'Everyone', tone: 'neutral' },
  { value: 'customers', label: 'Customers', icon: Users },
  { value: 'house', label: 'Master & sub-master', icon: Crown },
]

/**
 * Admin → Monthly earnings (2026-11-30, Dima: "a table with earnings from the
 * start, divided by month and user"). The API measures (MonthlyEarnings); this
 * page only filters and draws. Full admins only — names and dollars, like
 * Customers vs master.
 */
export default function AdminMonthlyEarnings() {
  const f = useUrlFilters(DEFAULTS, {
    allowed: { exchange: EXCHANGES.map((o) => o.value), show: SHOW.map((o) => o.value) },
  })
  const v = f.filters
  const { data, loading, error, reload } = useApiData(() => getMonthlyEarnings(v.exchange), [v.exchange])

  const rows = useMemo(
    () => (data?.rows ?? []).filter((r) => showRow(r, v.show as EarningsShow, v.q)),
    [data, v.show, v.q],
  )
  const { basis } = useFeeBasis()
  const showCustomersTotal = v.show !== 'house' && !v.q && rows.some((r) => r.role === 'customer')
  // The table on screen — filters and the "Profit shown" basis — as an Excel file.
  const download = () => {
    if (!data) return
    const today = localIsoDate()
    downloadXlsx(
      `pixel-alpha-monthly-earnings-${today}.xlsx`,
      earningsWorkbook(data, rows, basis, {
        exchangeLabel: EXCHANGES.find((o) => o.value === v.exchange)?.label ?? 'All',
        exportedOn: fmtMediumDate(today),
        customersTotal: showCustomersTotal,
      }),
    )
  }
  // The same rows as plain data: one line per user per month, both fee bases.
  const downloadCsvFile = () => {
    if (!data) return
    downloadCsv(`pixel-alpha-monthly-earnings-${localIsoDate()}.csv`, toCsv(earningsCsv(data, rows)))
  }
  const signature = [v.exchange, v.show, v.q].join('|')
  const first = useRef(signature)
  const changed = signature !== first.current

  if (error instanceof ApiError && error.status === 401) {
    return <Navigate to="/auth" replace />
  }

  const chips: ActiveFilterItem[] = []
  if (v.exchange !== 'all') {
    chips.push({ key: 'exchange', label: EXCHANGES.find((o) => o.value === v.exchange)?.label ?? v.exchange, onRemove: () => f.reset('exchange') })
  }
  if (v.show !== 'all') {
    chips.push({ key: 'show', label: SHOW.find((o) => o.value === v.show)?.label ?? v.show, onRemove: () => f.reset('show') })
  }
  if (v.q) chips.push({ key: 'q', label: `“${v.q}”`, onRemove: () => f.reset('q') })

  return (
    <AdminLayout
      title="Monthly earnings"
      subtitle="What every user made each month since they started trading."
    >
      <div className="mb-4 flex flex-col gap-3" data-aos="fade-up">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={download}
              disabled={!data || rows.length === 0}
              className={DOWNLOAD_BTN}
              title="Download the table below — with its filters and the fee basis — as an Excel file"
            >
              <Download size={15} />
              Download Excel
            </button>
            <button
              type="button"
              onClick={downloadCsvFile}
              disabled={!data || rows.length === 0}
              className={DOWNLOAD_BTN}
              title="Download the users below as a CSV: one line per user per month, before and after fees side by side"
            >
              <Download size={15} />
              Download CSV
            </button>
          </div>
          <FeeBasisSwitch />
        </div>
        <FilterPanel
          activeCount={chips.length}
          onClearAll={f.clear}
          summary={data ? `${rows.length} of ${data.rows.length} users · ${data.months.length} months` : undefined}
        >
          <div className={ROW}>
            <FilterGroup label="Exchange">
              <Segmented size="sm" value={v.exchange} onChange={(x) => f.set('exchange', x)} options={EXCHANGES} ariaLabel="Exchange" />
            </FilterGroup>
            <FilterGroup label="Show">
              <Segmented<EarningsShow> size="sm" value={v.show as EarningsShow} onChange={(x) => f.set('show', x)} options={SHOW} ariaLabel="Which users" />
            </FilterGroup>
            <FilterGroup label="User">
              <SearchField value={v.q} onChange={(x) => f.set('q', x)} placeholder="Search a name…" ariaLabel="Search a user" />
            </FilterGroup>
          </div>
        </FilterPanel>
        {chips.length > 0 && <ActiveFilters items={chips} onClearAll={f.clear} />}
      </div>

      {!data ? (
        <DataState loading={loading} error={error} onRetry={reload} label="monthly earnings" />
      ) : (
        <div
          key={signature}
          className={`${changed ? STAGGER_REVEAL : ''} transition-opacity duration-200 ${loading ? 'opacity-60' : ''}`}
          aria-busy={loading}
        >
          <EarningsTable
            rows={rows}
            months={data.months}
            customersTotal={data.customers_total}
            showCustomersTotal={showCustomersTotal}
          />
          <p className="mt-4 flex items-start gap-2 text-[12px] leading-relaxed text-muted">
            <Info size={14} className="mt-0.5 flex-none text-faint" />
            <span>
              Each cell is the profit from trades closed that month, and that profit as a % of the account’s
              average balance over the month (shown under it; hover the % to see the division). The average
              counts every day from the account’s first trade or transfer, each day’s opening balance, and
              leaves out days with nothing in the account, so the % always points the same way as the dollars.
              Deposits and withdrawals are never profit or loss: they move the average balance, not the
              profit. Total is the profit since the start over the average balance since the start. The
              P&amp;L calendar shows a daily % instead (each day on that day’s balance), so it can differ from
              this table in a month when a lot of money was added or withdrawn. Trades closed before 11 Sep
              2026 have no exchange fee on record, so before and after fees are the same for them. Months
              are UTC calendar months; real-money accounts only, disconnected accounts included. Click a name
              for that user’s analytics.
            </span>
          </p>
        </div>
      )}
    </AdminLayout>
  )
}
