import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  ArrowLeftRight,
  BellRing,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Coins,
  Globe2,
  House,
  Menu,
  Moon,
  Plane,
  ShieldCheck,
  Sun,
  Wallet,
  X,
} from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { useSettingsStore } from '../../stores/settingsStore'
import { usePwa } from '../../hooks/usePwa'
import { english } from '../../locales'
import NetworkStatusProvider from '../../app/NetworkStatusProvider'

const NAV_ITEMS = [
  { to: '/', label: english.navigation.overview, icon: House, group: 'Workspace', end: true },
  { to: '/rates', label: english.navigation.rates, icon: ChartNoAxesCombined, group: 'More' },
  { to: '/history', label: english.navigation.history, icon: Clock3, group: 'More' },
  { to: '/compare', label: english.navigation.compare, icon: Activity, group: 'More' },
  { to: '/pakistan', label: english.navigation.pakistan, icon: Globe2, group: 'More' },
  { to: '/freelance', label: english.navigation.freelance, icon: CircleDollarSign, group: 'Money tools' },
  { to: '/remittance', label: english.navigation.remittance, icon: ArrowLeftRight, group: 'Money tools' },
  { to: '/travel', label: english.navigation.travel, icon: Plane, group: 'Money tools' },
  { to: '/business', label: english.navigation.business, icon: BriefcaseBusiness, group: 'Money tools' },
  { to: '/holdings', label: english.navigation.holdings, icon: Wallet, group: 'Money tools' },
  { to: '/alerts', label: english.navigation.alerts, icon: BellRing, group: 'Money tools' },
  { to: '/settings', label: english.navigation.settings, icon: Coins, group: 'More' },
  { to: '/privacy', label: english.navigation.privacy, icon: ShieldCheck, group: 'More' },
]

function BrandMark({ small = false }: { small?: boolean }) {
  return (
    <svg
      className={small ? 'brand-symbol brand-symbol-small' : 'brand-symbol'}
      viewBox="0 0 48 48"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="44" height="44" rx="14" fill="currentColor" opacity=".13" />
      <path
        d="M12 19.5c0-2.4 1.9-4.3 4.3-4.3 1.1 0 2.1.4 2.9 1.1a8.6 8.6 0 0 1 15.5 4.3 5.3 5.3 0 0 1-.3 10.6H15.4a6.6 6.6 0 0 1-3.4-11.7Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path
        d="m19 25.5 3.3 3.3 6.7-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function AppShell() {
  const theme = useSettingsStore((state) => state.theme)
  const update = useSettingsStore((state) => state.update)
  const [menuOpen, setMenuOpen] = useState(false)
  const [actionNotice, setActionNotice] = useState('')
  const [online, setOnline] = useState(navigator.onLine)
  const menuTrigger = useRef<HTMLButtonElement>(null)
  const menuClose = useRef<HTMLButtonElement>(null)
  const drawer = useRef<HTMLDivElement>(null)
  const { updateAvailable, applyUpdate } = usePwa()
  const groups = [...new Set(NAV_ITEMS.map((item) => item.group))]
  const toggleTheme = () => update({ theme: theme === 'dark' ? 'light' : 'dark' })
  useEffect(() => {
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])
  useEffect(() => {
    const onActionFeedback = (event: Event) => {
      const message = (event as CustomEvent<unknown>).detail
      if (typeof message === 'string') setActionNotice(message)
    }
    window.addEventListener('forexpulse:action-feedback', onActionFeedback)
    return () => window.removeEventListener('forexpulse:action-feedback', onActionFeedback)
  }, [])
  useEffect(() => {
    if (!menuOpen) return
    const triggerOnOpen = menuTrigger.current
    menuClose.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        return
      }
      if (event.key !== 'Tab') return
      const focusable = [
        ...(drawer.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex="0"]',
        ) ?? []),
      ]
      const first = focusable.at(0)
      const last = focusable.at(-1)
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      triggerOnOpen?.focus()
    }
  }, [menuOpen])
  const renderLinks = (mobile = false) =>
    groups.map((group) => (
      <div className="nav-group" key={`${mobile}-${group}`}>
        <p className="nav-group-title">{group}</p>
        {NAV_ITEMS.filter((item) => item.group === group).map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
            onClick={() => setMenuOpen(false)}
          >
            <Icon size={17} strokeWidth={1.8} />
            <span>{label}</span>
            {mobile && <ChevronRight size={15} className="mobile-nav-chevron" />}
          </NavLink>
        ))}
      </div>
    ))

  return (
    <div className="app-frame">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <aside className="sidebar" aria-label={english.mainNavigation}>
        <NavLink to="/" className="brand-lockup" aria-label="ForexPulse overview">
          <span className="brand-icon">
            <BrandMark />
          </span>
          <span className="brand-copy">
            <strong>
              Forex<span>Pulse</span>
            </strong>
            <small>CURRENCY INTELLIGENCE</small>
          </span>
        </NavLink>
        <nav className="desktop-nav">{renderLinks()}</nav>
        <div className="sidebar-bottom">
          <div className="source-mini">
            <span className="source-mini-dot" />
            <span>Frankfurter reference data</span>
          </div>
          <p>Indicative rates · not trading quotes</p>
        </div>
      </aside>

      <div className="app-main-frame">
        <header className="topbar">
          <div className="mobile-brand">
            <span className="brand-icon">
              <BrandMark small />
            </span>
            <strong>
              Forex<span>Pulse</span>
            </strong>
          </div>
          <div className="topbar-message">
            <span className="topbar-dot" />
            {english.tagline}
          </div>
          <div className="topbar-actions">
            <span className="topbar-market">
              <span className="market-live-dot" />
              Daily reference rates
            </span>
            <button
              className="icon-action theme-toggle"
              type="button"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              onClick={toggleTheme}
            >
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button
              className="icon-action mobile-menu-toggle"
              ref={menuTrigger}
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
            >
              <Menu size={19} />
            </button>
          </div>
        </header>

        {updateAvailable && (
          <div className="pwa-update-banner" role="status">
            <span>A ForexPulse update is ready.</span>
            <button className="button button-primary button-small" onClick={applyUpdate} type="button">
              Update app
            </button>
          </div>
        )}
        {!online && (
          <div className="offline-banner" role="status">
            <span className="offline-indicator" />
            {english.offline}
          </div>
        )}
        {actionNotice && (
          <div className="action-feedback-banner" role="status">
            {actionNotice}
          </div>
        )}
        <NetworkStatusProvider online={online}>
          <main id="main-content" className="main-content">
            <Outlet />
          </main>
        </NetworkStatusProvider>
        <footer className="app-footer">
          <span>{english.notFinancialAdvice}</span>
          <NavLink to="/privacy">Rates, privacy & methodology</NavLink>
        </footer>
      </div>

      <nav className="mobile-bottom-nav" aria-label={english.mobileNavigation}>
        <NavLink to="/" end>
          <House size={18} />
          <span>Home</span>
        </NavLink>
        <NavLink to="/rates">
          <ChartNoAxesCombined size={18} />
          <span>Rates</span>
        </NavLink>
        <NavLink to="/history">
          <Clock3 size={18} />
          <span>History</span>
        </NavLink>
        <NavLink to="/remittance">
          <ArrowLeftRight size={18} />
          <span>Remit</span>
        </NavLink>
        <button type="button" onClick={() => setMenuOpen(true)} aria-label="Open all tools">
          <Menu size={18} />
          <span>More</span>
        </button>
      </nav>

      {menuOpen && (
        <div className="mobile-drawer-backdrop" role="presentation" onClick={() => setMenuOpen(false)}>
          <div
            ref={drawer}
            className="mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Application navigation"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mobile-drawer-head">
              <span className="brand-lockup">
                <span className="brand-icon">
                  <BrandMark small />
                </span>
                <span className="brand-copy">
                  <strong>
                    Forex<span>Pulse</span>
                  </strong>
                </span>
              </span>
              <button
                ref={menuClose}
                className="icon-action"
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMenuOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <nav className="mobile-drawer-nav">{renderLinks(true)}</nav>
          </div>
        </div>
      )}
    </div>
  )
}
