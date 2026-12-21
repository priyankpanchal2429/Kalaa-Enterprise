import { useRef } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiBox3Line,
  RiFileList3Line,
  RiHome4Line,
  RiLogoutBoxRLine,
  RiMoonLine,
  RiNotification3Line,
  RiRefreshLine,
  RiSearchLine,
  RiShoppingCart2Line,
  RiSunLine,
  RiUser3Line,
  RiWallet3Line,
} from '@remixicon/react';
import { useApp } from '@/contexts/AppContext';
import { BrandLockup } from '@/components/BrandLogo';
import { Counter } from '@/components/base/badges/counter';
import { ThemeToggle } from '@/components/application/theme/theme-toggle';
import { MobileDock } from '@/components/MobileDock';
import { PullToRefresh } from '@/components/PullToRefresh';
import { useAppManifest } from '@/lib/useAppManifest';
import { cx } from '@/utils/cx';

const navItems = [
  { to: '/customer', label: 'Home', icon: RiHome4Line, end: true },
  { to: '/customer/products', label: 'Products', icon: RiBox3Line },
  { to: '/customer/orders', label: 'Orders', icon: RiFileList3Line },
  { to: '/customer/payments', label: 'Ledger', icon: RiWallet3Line },
  { to: '/customer/profile', label: 'Account', icon: RiUser3Line },
];

export function CustomerLayout() {
  useAppManifest('customer');
  const { user, cart, logout, theme, toggleTheme, refreshing, triggerRefresh } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const cartCount = cart.length;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[var(--fintech-canvas)] lg:h-auto lg:min-h-dvh lg:flex-row lg:overflow-visible">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border-default bg-[var(--fintech-surface)] px-3.5 py-5 lg:flex">
        <div className="mb-6 px-1.5">
          <BrandLockup size="md" />
        </div>

        <nav className="flex-1 space-y-1" aria-label="Customer navigation">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cx(
                  'flex h-10 items-center justify-between rounded-xl px-3 text-body-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus',
                  isActive
                    ? 'fintech-black-card text-white font-semibold shadow-xs'
                    : 'text-text-secondary hover:bg-background-secondary-default hover:text-text-primary',
                )
              }
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span>{label}</span>
              </span>
            </NavLink>
          ))}
        </nav>

        <div className="space-y-2 border-t border-separator-border pt-4">
          <button
            onClick={() => navigate('/customer/products?cart=open')}
            className="flex h-10 w-full items-center justify-between rounded-xl bg-[var(--fintech-surface-soft)] px-3 text-body-medium text-text-primary transition-colors hover:opacity-90 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <RiShoppingCart2Line className="h-4 w-4 text-foreground-icon-secondary" />
              Cart
            </span>
            <Counter color="neutral">{cartCount}</Counter>
          </button>

          <ThemeToggle className="rounded-xl px-3 py-2" />

          <div className="rounded-xl bg-[var(--fintech-surface-soft)] px-3 py-2.5">
            <p className="truncate text-footnote-semibold text-text-primary">
              {user?.companyName || user?.name}
            </p>
            <p className="doc-code truncate text-caption-1-regular text-text-tertiary">
              {user?.customerCode || user?.mobile}
            </p>
          </div>

          <button
            onClick={logout}
            className="flex h-9 w-full items-center gap-2.5 rounded-xl px-3 text-footnote-medium text-status-rose-text transition-colors hover:bg-status-rose-background cursor-pointer"
          >
            <RiLogoutBoxRLine className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile PWA Header */}
      <header className="pt-safe z-30 shrink-0 bg-[var(--fintech-canvas)] lg:hidden">
        <div className="app-gutter flex min-h-[52px] items-center justify-between gap-3 pb-2">
          <BrandLockup size="sm" />
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void triggerRefresh()}
              disabled={refreshing}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-border-default bg-[var(--fintech-surface)] text-text-primary shadow-xs transition-opacity active:opacity-80 disabled:opacity-70 cursor-pointer"
              aria-label="Refresh page"
            >
              <RiRefreshLine className={cx('h-4.5 w-4.5', refreshing && 'animate-spin')} />
            </button>
            <button
              onClick={toggleTheme}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-border-default bg-[var(--fintech-surface)] text-text-primary shadow-xs transition-opacity active:opacity-80 cursor-pointer"
              aria-label="Toggle theme"
            >
              {theme === 'light' ? (
                <RiMoonLine className="h-4.5 w-4.5" />
              ) : (
                <RiSunLine className="h-4.5 w-4.5" />
              )}
            </button>
            <button
              onClick={() => navigate('/customer/profile?tab=notifications')}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-border-default bg-[var(--fintech-surface)] text-text-primary shadow-xs transition-opacity active:opacity-80 cursor-pointer"
              aria-label="Open notifications"
            >
              <RiNotification3Line className="h-4.5 w-4.5" />
            </button>
            <button
              onClick={() => navigate('/customer/products?cart=open')}
              className="relative flex h-11 w-11 items-center justify-center rounded-full border border-border-default bg-[var(--fintech-surface)] text-text-primary shadow-xs transition-opacity active:opacity-80 cursor-pointer"
              aria-label={`Open cart (${cartCount} items)`}
            >
              <RiShoppingCart2Line className="h-4.5 w-4.5" />
              {cartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-status-rose-text px-1 text-[10px] font-semibold text-white tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden lg:overflow-visible">
        {/* Desktop Topbar */}
        <header className="hidden items-center justify-between gap-4 px-7 pt-5 pb-1 lg:flex">
          <div>
            <h1 className="text-[22px] font-bold tracking-[-0.02em] text-text-primary">
              Hello, {user?.companyName || user?.name}
            </h1>
            <p className="text-[12.5px] text-text-secondary">
              Your wholesale orders, deliveries, and payment ledger
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/customer/products')}
              className="flex h-9 items-center gap-2 rounded-full border border-border-default bg-[var(--fintech-surface)] px-3.5 text-[12.5px] text-text-tertiary shadow-xs transition-colors hover:text-text-primary cursor-pointer"
            >
              <RiSearchLine className="h-3.5 w-3.5" />
              <span>Search products or SKU...</span>
            </button>
            <button
              type="button"
              onClick={() => void triggerRefresh()}
              disabled={refreshing}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-border-default bg-[var(--fintech-surface)] text-text-primary shadow-xs transition-opacity hover:opacity-80 disabled:opacity-60 cursor-pointer"
              aria-label="Refresh data"
              title="Refresh"
            >
              <RiRefreshLine className={cx('h-4 w-4', refreshing && 'animate-spin')} />
            </button>
            <button
              type="button"
              onClick={() => navigate('/customer/profile?tab=notifications')}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-border-default bg-[var(--fintech-surface)] text-text-primary shadow-xs cursor-pointer"
              aria-label="Notifications"
            >
              <RiNotification3Line className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/customer/products')}
              className="flex h-9 items-center gap-1.5 rounded-full bg-text-primary px-4 text-[12.5px] font-semibold text-background-primary-default transition-opacity hover:opacity-90 cursor-pointer"
            >
              <RiAddLine className="h-4 w-4" />
              <span>New Order</span>
            </button>
          </div>
        </header>

        <main
          ref={mainRef}
          className="app-gutter pwa-main-scroll smooth-scroll w-full flex-1 overflow-y-auto overscroll-y-contain lg:overflow-visible"
        >
          <PullToRefresh scrollRef={mainRef}>
            <div key={location.pathname} className="animate-page w-full">
              <Outlet />
            </div>
          </PullToRefresh>
        </main>
      </div>

      <MobileDock items={navItems} ariaLabel="Mobile navigation" />
    </div>
  );
}
