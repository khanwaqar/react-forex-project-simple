import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import AppShell from '../components/layout/AppShell'
import AppProviders from './AppProviders'
import { LoadingState } from '../components/ui/Primitives'
import { useSettingsStore } from '../stores/settingsStore'

const DashboardPage = lazy(() => import('../features/converter/DashboardPage'))
const RatesPage = lazy(() => import('../features/rates/RatesPage'))
const HistoryPage = lazy(() => import('../features/historical-rates/HistoryPage'))
const ComparisonPage = lazy(() => import('../features/comparison/ComparisonPage'))
const WatchlistPage = lazy(() => import('../features/watchlist/WatchlistPage'))
const AlertsPage = lazy(() => import('../features/alerts/AlertsPage'))
const FreelancePage = lazy(() => import('../features/freelance/FreelancePage'))
const RemittancePage = lazy(() => import('../features/remittance/RemittancePage'))
const TravelPage = lazy(() => import('../features/travel/TravelPage'))
const BusinessPage = lazy(() => import('../features/business/BusinessPage'))
const HoldingsPage = lazy(() => import('../features/holdings/HoldingsPage'))
const PakistanPage = lazy(() => import('../features/pakistan/PakistanPage'))
const SettingsPage = lazy(() => import('../features/settings/SettingsPage'))
const PrivacyPage = lazy(() => import('../features/settings/PrivacyPage'))
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'))

function StartupDefaults() {
  const update = useSettingsStore((state) => state.update)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const amount = params.get('amount')
    if (amount && /^\d{1,32}(?:\.\d{0,12})?$/.test(amount)) update({ defaultAmount: amount })
  }, [update])
  return null
}

export default function App() {
  useEffect(() => {
    document.documentElement.dataset.app = 'forexpulse'
  }, [])
  return (
    <AppProviders>
      <BrowserRouter>
        <StartupDefaults />
        <Suspense
          fallback={
            <div className="route-loading">
              <LoadingState label="Opening ForexPulse" />
            </div>
          }
        >
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<DashboardPage />} />
              <Route path="rates" element={<RatesPage />} />
              <Route path="history" element={<HistoryPage />} />
              <Route path="compare" element={<ComparisonPage />} />
              <Route path="watchlist" element={<WatchlistPage />} />
              <Route path="alerts" element={<AlertsPage />} />
              <Route path="freelance" element={<FreelancePage />} />
              <Route path="remittance" element={<RemittancePage />} />
              <Route path="travel" element={<TravelPage />} />
              <Route path="business" element={<BusinessPage />} />
              <Route path="holdings" element={<HoldingsPage />} />
              <Route path="pakistan" element={<PakistanPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="privacy" element={<PrivacyPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AppProviders>
  )
}
