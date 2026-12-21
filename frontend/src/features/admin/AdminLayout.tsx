import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiBox3Line,
  RiDashboardLine,
  RiFileList3Line,
  RiGroupLine,
  RiLogoutBoxRLine,
  RiMoonLine,
  RiSearchLine,
  RiSettings3Line,
  RiSunLine,
  RiWallet3Line,
} from '@remixicon/react';
import { useApp } from '@/contexts/AppContext';
import { BrandLockup } from '@/components/BrandLogo';
import { Avatar } from '@/components/base/avatar/avatar';
import { ThemeToggle } from '@/components/application/theme/theme-toggle';
import { useAppManifest } from '@/lib/useAppManifest';
import { cx } from '@/utils/cx';

const navItems = [
  { to: '/admin', label: 'Home', desktopLabel: 'Dashboard', icon: RiDashboardLine, end: true },
  { to: '/admin/orders', label: 'Orders', desktopLabel: 'Orders', icon: RiFileList3Line },
  { to: '/admin/products', label: 'Products', desktopLabel: 'Products', icon: RiBox3Line },
  { to: '/admin/customers', label: 'Clients', desktopLabel: 'Customers', icon: RiGroupLine },
  { to: '/admin/payments', label: 'Ledger', desktopLabel: 'Payments & Ledger', icon: RiWallet3Line },
  { to: '/admin/settings', label: 'Settings', desktopLabel: 'Settings', icon: RiSettings3Line },
];

export function AdminLayout() {
  useAppManifest('admin');
  const { user, logout, theme, toggleTheme } = useApp();
  const navigate = useNavigate();

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[var(--fintech-canvas)] lg:h-auto lg:min-h-dvh lg:flex-row lg:overflow-visible">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border-default bg-[var(--fintech-surface)] px-3.5 py-5 lg:flex">
        <div className="mb-6 px-1.5">
          <BrandLockup size="md" badge="Admin" />
        </div>

        <nav className="flex-1 space-y-1" aria-label="Admin navigation">
          {navItems.map(({ to, desktopLabel, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cx(
                  'flex h-10 items-center gap-2.5 rounded-xl px-3 text-body-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus',
                  isActive
                    ? 'fintech-black-card text-white font-semibold shadow-xs'
                    : 'text-text-secondary hover:bg-background-secondary-default hover:text-text-primary',
                )
              }
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span>{desktopLabel}</span>
            </NavLink>
          ))}
        </nav>

        <div className="space-y-2 border-t border-separator-border pt-4">
          <div className="flex items-center justify-between px-3 py-1">
            <span className="text-footnote-medium text-text-secondary">Appearance</span>
            <ThemeToggle />
          </div>

          <div className="flex items-center gap-2.5 rounded-xl bg-[var(--fintech-surface-soft)] px-3 py-2.5">
            <Avatar size="md" initials={(user?.name || 'AD').slice(0, 2).toUpperCase()} />
            <div className="min-w-0">
              <p className="truncate text-footnote-semibold text-text-primary">{user?.name}</p>
              <p className="doc-code truncate text-caption-1-regular text-text-tertiary">
                @{user?.username}
              </p>
            </div>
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
        <div className="app-gutter flex min-h-[54px] items-center justify-between gap-3 py-2">
          <BrandLockup size="sm" badge="Admin" />
          <button
            onClick={toggleTheme}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border-default bg-[var(--fintech-surface)] text-text-primary shadow-xs transition-colors cursor-pointer"
            aria-label="Toggle color theme"
          >
            {theme === 'light' ? (
              <RiMoonLine className="h-4 w-4" />
            ) : (
              <RiSunLine className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden lg:overflow-visible">
        {/* Desktop Topbar */}
        <header className="hidden items-center justify-between gap-4 px-7 pt-5 pb-1 lg:flex">
          <div>
            <h1 className="text-[22px] font-bold tracking-[-0.02em] text-text-primary">
              Hello, {user?.name || 'Admin'}
            </h1>
            <p className="text-[12.5px] text-text-secondary">
              Wholesale orders, receivables, and live dispatch overview
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/admin/orders')}
              className="flex h-9 items-center gap-2 rounded-full border border-border-default bg-[var(--fintech-surface)] px-3.5 text-[12.5px] text-text-tertiary shadow-xs transition-colors hover:text-text-primary cursor-pointer"
            >
              <RiSearchLine className="h-3.5 w-3.5" />
              <span>Search orders or clients...</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin/payments')}
              className="flex h-9 items-center gap-1.5 rounded-full bg-text-primary px-4 text-[12.5px] font-semibold text-background-primary-default transition-opacity hover:opacity-90 cursor-pointer"
            >
              <RiAddLine className="h-4 w-4" />
              <span>Add Payment</span>
            </button>
          </div>
        </header>

        <main className="app-gutter pwa-main-scroll smooth-scroll mx-auto w-full max-w-7xl flex-1 overflow-y-auto overscroll-y-contain lg:overflow-visible">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Admin mobile navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-border-default bg-[var(--fintech-surface)] px-1 pt-1.5 lg:hidden"
      >
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cx(
                'flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium transition-colors',
                isActive ? 'text-text-primary font-semibold' : 'text-text-tertiary',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cx(
                    'flex h-7 w-10 items-center justify-center rounded-full transition-colors',
                    isActive && 'bg-[var(--fintech-surface-soft)]',
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="truncate">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
