import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  RiBox3Line,
  RiFileList3Line,
  RiHome4Line,
  RiLogoutBoxRLine,
  RiMoonLine,
  RiNotification3Line,
  RiShoppingCart2Line,
  RiSunLine,
  RiUser3Line,
  RiWallet3Line,
} from '@remixicon/react';
import { useApp } from '@/contexts/AppContext';
import { BrandLockup } from '@/components/BrandLogo';
import { Counter } from '@/components/base/badges/counter';
import { ThemeToggle } from '@/components/application/theme/theme-toggle';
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
  const { user, cart, logout, theme, toggleTheme } = useApp();
  const navigate = useNavigate();
  const cartCount = cart.length;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background-full lg:h-auto lg:min-h-dvh lg:flex-row lg:overflow-visible">
      {/* Desktop BoardUI Sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-separator-border bg-background-primary-default px-3.5 py-5 lg:flex">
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
                    ? 'bg-background-secondary-default text-text-primary font-semibold'
                    : 'text-text-secondary hover:bg-background-primary-hover hover:text-text-primary',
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
            className="flex h-10 w-full items-center justify-between rounded-xl border border-border-default bg-background-secondary-default px-3 text-body-medium text-text-primary transition-colors hover:bg-background-secondary-hover cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <RiShoppingCart2Line className="h-4 w-4 text-foreground-icon-secondary" />
              Cart
            </span>
            <Counter color="neutral">{cartCount}</Counter>
          </button>

          <div className="flex items-center justify-between px-3 py-1">
            <span className="text-footnote-medium text-text-secondary">Appearance</span>
            <ThemeToggle />
          </div>

          <div className="rounded-xl bg-background-secondary-default px-3 py-2.5">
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
      <header className="pt-safe z-30 shrink-0 border-b border-separator-border bg-background-primary-default lg:hidden">
        <div className="app-gutter flex min-h-[52px] items-center justify-between gap-3 py-2">
          <BrandLockup size="sm" />
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-border-default bg-background-secondary-default text-text-primary transition-colors hover:bg-background-secondary-hover cursor-pointer"
              aria-label="Toggle theme"
            >
              {theme === 'light' ? (
                <RiMoonLine className="h-4 w-4" />
              ) : (
                <RiSunLine className="h-4 w-4" />
              )}
            </button>
            <button
              onClick={() => navigate('/customer/profile?tab=notifications')}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-border-default bg-background-secondary-default text-text-primary transition-colors hover:bg-background-secondary-hover cursor-pointer"
              aria-label="Open notifications"
            >
              <RiNotification3Line className="h-4 w-4" />
            </button>
            <button
              onClick={() => navigate('/customer/products?cart=open')}
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-border-default bg-background-secondary-default text-text-primary transition-colors hover:bg-background-secondary-hover cursor-pointer"
              aria-label={`Open cart (${cartCount} items)`}
            >
              <RiShoppingCart2Line className="h-4 w-4" />
              {cartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-status-rose-text px-1 text-[10px] font-semibold text-white tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="app-gutter pwa-main-scroll mx-auto w-full max-w-6xl flex-1 overflow-y-auto overscroll-y-contain lg:overflow-visible">
        <Outlet />
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-separator-border bg-background-primary-default/95 px-2 pt-1.5 backdrop-blur-md lg:hidden"
      >
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cx(
                'flex flex-col items-center justify-center gap-0.5 py-1 text-[10.5px] font-medium transition-colors',
                isActive ? 'text-text-primary font-semibold' : 'text-text-tertiary',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cx(
                    'flex h-7 w-11 items-center justify-center rounded-full transition-colors',
                    isActive && 'bg-background-secondary-default',
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
