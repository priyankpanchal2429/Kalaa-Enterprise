import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiBox3Line,
  RiDashboardLine,
  RiFileList3Line,
  RiGroupLine,
  RiLogoutBoxRLine,
  RiMoonLine,
  RiMore2Fill,
  RiRefreshLine,
  RiSearchLine,
  RiSettings3Line,
  RiSunLine,
  RiWallet3Line,
} from '@remixicon/react';
import { useApp } from '@/contexts/AppContext';
import { BrandLockup } from '@/components/BrandLogo';
import { Avatar } from '@/components/base/avatar/avatar';
import { ThemeToggle } from '@/components/application/theme/theme-toggle';
import { MobileDock } from '@/components/MobileDock';
import { PullToRefresh } from '@/components/PullToRefresh';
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

const mobileDockItems = navItems.filter((item) => item.to !== '/admin/settings');

export function AdminLayout() {
  useAppManifest('admin');
  const { user, logout, theme, toggleTheme, refreshing, triggerRefresh } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [menuOpen]);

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
          <ThemeToggle className="rounded-xl px-3 py-2" />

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

      {/* Mobile PWA Header with Admin badge + 3-dot menu (Settings + Dark mode) */}
      <header className="pt-safe z-30 shrink-0 bg-[var(--fintech-canvas)] lg:hidden">
        <div className="app-gutter flex min-h-[52px] items-center justify-between gap-3 pb-2">
          <BrandLockup size="sm" />
          <div className="relative flex shrink-0 items-center gap-2" ref={menuRef}>
            <button
              type="button"
              onClick={() => void triggerRefresh()}
              disabled={refreshing}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border-default bg-[var(--fintech-surface)] text-text-primary shadow-xs transition-opacity active:opacity-80 disabled:opacity-70 cursor-pointer"
              aria-label="Refresh page"
            >
              <RiRefreshLine className={cx('h-4.5 w-4.5', refreshing && 'animate-spin')} />
            </button>
            <span className="rounded-full border border-border-default bg-[var(--fintech-surface)] px-3 py-1 text-caption-1-semibold text-text-secondary shadow-xs">
              Admin
            </span>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border-default bg-[var(--fintech-surface)] text-text-primary shadow-xs transition-opacity active:opacity-80 cursor-pointer"
              aria-label="Open menu"
              aria-expanded={menuOpen}
            >
              <RiMore2Fill className="h-5 w-5" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="animate-page absolute right-0 top-11 z-50 w-52 rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-1.5 shadow-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate('/admin/settings');
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-body-medium text-text-primary transition-colors hover:bg-[var(--fintech-surface-soft)] cursor-pointer"
                >
                  <RiSettings3Line className="h-4 w-4 text-text-secondary" />
                  <span>Settings</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    toggleTheme();
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-body-medium text-text-primary transition-colors hover:bg-[var(--fintech-surface-soft)] cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    {theme === 'light' ? (
                      <RiMoonLine className="h-4 w-4 text-text-secondary" />
                    ) : (
                      <RiSunLine className="h-4 w-4 text-text-secondary" />
                    )}
                    <span>Dark mode</span>
                  </span>
                  <span className="text-caption-1-semibold text-text-secondary">
                    {theme === 'dark' ? 'On' : 'Off'}
                  </span>
                </button>
              </div>
            )}
          </div>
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
              onClick={() => navigate('/admin/payments')}
              className="flex h-9 items-center gap-1.5 rounded-full bg-text-primary px-4 text-[12.5px] font-semibold text-background-primary-default transition-opacity hover:opacity-90 cursor-pointer"
            >
              <RiAddLine className="h-4 w-4" />
              <span>Add Payment</span>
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

      <MobileDock items={mobileDockItems} ariaLabel="Admin mobile navigation" />
    </div>
  );
}
