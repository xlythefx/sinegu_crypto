import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from './theme'
import { PortalSwitchProvider } from './components/ui/PortalSwitchOverlay'
import { ExchangeFilterProvider } from './context/ExchangeFilterContext'
import { FeeBasisProvider } from './context/FeeBasisContext'
import ProdApiBadge from './components/ui/ProdApiBadge'
import CookieConsent from './components/ui/CookieConsent'
import VisitTracker from './components/visits/VisitTracker'
import NewVersionPrompt from './components/ui/NewVersionPrompt'
import Landing from './pages/Landing'
import LandingClassic from './pages/LandingClassic'
import LandingV2 from './pages/LandingV2'
import { CLASSIC_LANDING_PATH, LANDING_PREVIEW_PATH } from './lib/routes'
import Auth from './pages/Auth'
import ForgotPassword from './pages/ForgotPassword'
import VerifyEmail from './pages/VerifyEmail'
import DiscordStart from './pages/DiscordStart'
import DiscordCallback from './pages/DiscordCallback'
import DiscordTerms from './pages/DiscordTerms'
import Terms from './pages/Terms'
import Privacy from './pages/Privacy'
import RiskDisclosure from './pages/RiskDisclosure'
import Contact from './pages/Contact'
import Faq from './pages/Faq'
import NotFound from './pages/NotFound'
import TradingBot from './pages/TradingBot'
import BinanceGuide from './pages/BinanceGuide'
import BinanceOffer from './pages/BinanceOffer'
import { BINANCE_OFFER_PATH } from './lib/binanceOffer'
import Dashboard from './pages/Dashboard'
import Positions from './pages/Positions'
import Exchanges from './pages/Exchanges'
import ConnectExchange from './pages/ConnectExchange'
import Settings from './pages/Settings'
import Analytics from './pages/Analytics'
import StrategyDetail from './pages/StrategyDetail'
import AssetPerformance from './pages/AssetPerformance'
import Invoices from './pages/Invoices'
import InvoiceDetail from './pages/InvoiceDetail'
import Referrals from './pages/Referrals'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminAssets from './pages/admin/AdminAssets'
import AdminUsers from './pages/admin/AdminUsers'
import AdminApiKeys from './pages/admin/AdminApiKeys'
import AdminUserDetail from './pages/admin/AdminUserDetail'
import AdminStrategies from './pages/admin/AdminStrategies'
import AdminSandbox from './pages/admin/AdminSandbox'
import AdminEmailTemplates from './pages/admin/AdminEmailTemplates'
import AdminManualTrade from './pages/admin/AdminManualTrade'
import AdminStrategyDetail from './pages/admin/AdminStrategyDetail'
import AdminVsMaster from './pages/admin/AdminVsMaster'
import AdminMonthlyEarnings from './pages/admin/AdminMonthlyEarnings'
import AdminActivity from './pages/admin/AdminActivity'
import AdminNotifications from './pages/admin/AdminNotifications'
import AdminPositions from './pages/admin/AdminPositions'
import AdminEngine from './pages/admin/AdminEngine'
import AdminTradeLogs from './pages/admin/AdminTradeLogs'
import AdminExecution from './pages/admin/AdminExecution'
import AdminWebhooks from './pages/admin/AdminWebhooks'
import AdminErrorBot from './pages/admin/AdminErrorBot'
import AdminAiAccess from './pages/admin/AdminAiAccess'
import AdminCreatives from './pages/admin/AdminCreatives'
// The video editor carries the timeline, the drawing code and (on Export) the
// encoder — loaded only when someone opens it, so the rest of the app stays light.
const AdminCreativeEditor = lazy(() => import('./pages/admin/AdminCreativeEditor'))
import AdminInvoiceHistory from './pages/admin/AdminInvoiceHistory'
import AdminInvoiceDetail from './pages/admin/AdminInvoiceDetail'
import AdminServices from './pages/admin/AdminServices'
import AdminDatabase from './pages/admin/AdminDatabase'
import AdminTronTransfers from './pages/admin/AdminTronTransfers'
import AdminReferrals from './pages/admin/AdminReferrals'
import AdminReleasePayment from './pages/admin/AdminReleasePayment'
import AdminTodo from './pages/admin/AdminTodo'
import AdminVisitors from './pages/admin/AdminVisitors'
import AdminAssetEditor from './pages/admin/AdminAssetEditor'

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <PortalSwitchProvider>
          {/* Above the routes, not inside DashboardLayout: the PAGES read the
              filter (Dashboard, Positions, Asset Performance pass it to the
              API) and each page renders its own layout, so a provider inside
              the layout sat BELOW its readers — they got the default 'all'
              while the pills changed a value nobody read. */}
          <ExchangeFilterProvider>
            {/* The After fees / Before fees switch: same reason, same place. */}
            <FeeBasisProvider>
            <Routes>
              <Route path="/" element={<Landing />} />
              {/* The home page before the 2026-11-27 redesign (noindex). */}
              <Route path={CLASSIC_LANDING_PATH} element={<LandingClassic />} />
              <Route path="/v2" element={<LandingV2 />} />
              {/* The redesign's old preview address: it IS the home page now. */}
              <Route path={LANDING_PREVIEW_PATH} element={<Navigate to="/" replace />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/auth/forgot" element={<ForgotPassword />} />
              <Route path="/auth/verify" element={<VerifyEmail />} />
              <Route path="/auth/discord/start" element={<DiscordStart />} />
              <Route path="/auth/discord/callback" element={<DiscordCallback />} />
              <Route path="/auth/discord/terms" element={<DiscordTerms />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/risk" element={<RiskDisclosure />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/faq" element={<Faq />} />
              <Route path="/trading-bot" element={<TradingBot />} />
              <Route path="/docs/binance" element={<BinanceGuide />} />
              <Route path={BINANCE_OFFER_PATH} element={<BinanceOffer />} />
              <Route path="/dashboard/analytics" element={<Analytics />} />
              <Route path="/dashboard/strategies/:strategyKey" element={<StrategyDetail />} />
              <Route path="/dashboard/positions" element={<Positions />} />
              <Route path="/dashboard/exchanges/connect" element={<ConnectExchange />} />
              <Route path="/dashboard/exchanges" element={<Exchanges />} />
              <Route path="/dashboard/asset-performance" element={<AssetPerformance />} />
              <Route path="/dashboard/invoices/:id" element={<InvoiceDetail />} />
              <Route path="/dashboard/invoices" element={<Invoices />} />
              <Route path="/dashboard/referrals" element={<Referrals />} />
              <Route path="/dashboard/settings" element={<Settings />} />
              <Route path="/dashboard" element={<Dashboard />} />
              {/* An address under /dashboard that is no page (a typo, an old
                  link) goes to the dashboard itself. It used to RENDER the
                  dashboard under the wrong address, with no menu item lit. */}
              <Route path="/dashboard/*" element={<Navigate to="/dashboard" replace />} />
              <Route path="/admin/users/:uniId" element={<AdminUserDetail />} />
              <Route path="/admin/users" element={<AdminUsers />} />
              <Route path="/admin/api-keys" element={<AdminApiKeys />} />
              <Route path="/admin/strategies/:key" element={<AdminStrategyDetail />} />
              <Route path="/admin/vs-master" element={<AdminVsMaster />} />
              <Route path="/admin/monthly-earnings" element={<AdminMonthlyEarnings />} />
              <Route path="/admin/activity" element={<AdminActivity />} />
              <Route path="/admin/notifications" element={<AdminNotifications />} />
              <Route path="/admin/strategies" element={<AdminStrategies />} />
              <Route path="/admin/assets/new" element={<AdminAssetEditor />} />
              <Route path="/admin/assets/:assetId/edit" element={<AdminAssetEditor />} />
              <Route path="/admin/assets" element={<AdminAssets />} />
              <Route path="/admin/positions" element={<AdminPositions />} />
              <Route path="/admin/engine" element={<AdminEngine />} />
              <Route path="/admin/trade-logs" element={<AdminTradeLogs />} />
              <Route path="/admin/execution" element={<AdminExecution />} />
              <Route path="/admin/webhooks" element={<AdminWebhooks />} />
              <Route path="/admin/error-bot" element={<AdminErrorBot />} />
              <Route path="/admin/ai-access" element={<AdminAiAccess />} />
              <Route path="/admin/creatives" element={<AdminCreatives />} />
              <Route
                path="/admin/creatives/editor/:id"
                element={
                  <Suspense fallback={null}>
                    <AdminCreativeEditor />
                  </Suspense>
                }
              />
              <Route path="/admin/invoices/:id" element={<AdminInvoiceDetail />} />
              <Route path="/admin/invoices" element={<AdminInvoiceHistory />} />
              <Route path="/admin/referrals/release/:referrerUniId" element={<AdminReleasePayment />} />
              <Route path="/admin/referrals" element={<AdminReferrals />} />
              <Route path="/admin/sandbox/manual-trade" element={<AdminManualTrade />} />
              <Route path="/admin/sandbox/emails" element={<AdminEmailTemplates />} />
              <Route path="/admin/sandbox/emails/:slug" element={<AdminEmailTemplates />} />
              <Route path="/admin/sandbox" element={<AdminSandbox />} />
              <Route path="/admin/services" element={<AdminServices />} />
              {/* The old System Resources page (sample figures) became Services, 2026-12-09. */}
              <Route path="/admin/resources" element={<Navigate to="/admin/services" replace />} />
              <Route path="/admin/database" element={<AdminDatabase />} />
              <Route path="/admin/tron-transfers" element={<AdminTronTransfers />} />
              <Route path="/admin/todo" element={<AdminTodo />} />
              <Route path="/admin/visitors" element={<AdminVisitors />} />
              <Route path="/admin/*" element={<AdminDashboard />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            </FeeBasisProvider>
          </ExchangeFilterProvider>
          <ProdApiBadge />
          <CookieConsent />
          <VisitTracker />
          <NewVersionPrompt />
        </PortalSwitchProvider>
      </BrowserRouter>
    </ThemeProvider>
  )
}

export default App
