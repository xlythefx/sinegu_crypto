import DashboardLayout from '../components/dashboard/DashboardLayout'
import AnalyticsView from '../components/analytics/AnalyticsView'
import { EXCHANGE_ORDER } from '../components/exchanges/meta'
import { useExchangeFilter, type ExchangeFilter } from '../context/ExchangeFilterContext'
import { getAnalytics } from '../services/analytics'

const isExchangeFilter = (x: string): x is ExchangeFilter =>
  x === 'all' || (EXCHANGE_ORDER as readonly string[]).includes(x)

export default function Analytics() {
  // The top bar's exchange pills and the Filters card's exchange chips are
  // ONE setting here (2026-12-05) — the pills used to change nothing on this
  // page. The choice is the same device-wide one the dashboard reads.
  const { exchange, setExchange } = useExchangeFilter()
  return (
    <DashboardLayout title="Performance Analytics">
      <AnalyticsView
        fetchAnalytics={getAnalytics}
        exchange={exchange}
        onExchangeChange={(x) => {
          if (isExchangeFilter(x)) setExchange(x)
        }}
      />
    </DashboardLayout>
  )
}
