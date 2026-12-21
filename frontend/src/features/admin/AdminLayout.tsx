import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiBox3Line,
  RiContrast2Line,
  RiDashboardLine,
  RiFileList3Line,
  RiGroupLine,
  RiLogoutBoxRLine,
  RiMoonLine,
  RiMore2Fill,
  RiSearchLine,
  RiSettings3Line,
  RiSunLine,
  RiWallet3Line,
} from '@remixicon/react';
import { useApp } from '@/contexts/AppContext';
import { BrandLockup } from '@/components/BrandLogo';
import { Avatar } from '@/components/base/avatar/avatar';
import { MobileDock } from '@/components/MobileDock';
import { PullToRefresh } from '@/components/PullToRefresh';
import { prefetchRoute, warmRoleRoutes } from '@/lib/cache';
import { useAppManifest } from '@/lib/useAppManifest';
import { cx } from '@/utils/cx';

const navItems = [
  { to: '/admin', label: 'Home', desktopLabel: 'Overview', icon: RiDashboardLine, end: true },
  { to: '/admin/orders', label: 'Orders', desktopLabel: 'Orders', icon: RiFileList3Line },
  { to: '/admin/products', label: 'Products', desktopLabel: 'Products', icon: RiBox3Line },
  { to: '/admin/customers', label: 'Clients', desktopLabel: 'Customers', icon: RiGroupLine },
  { to: '/admin/payments', label: 'Ledger', desktopLabel: 'Payments & Ledger', icon: RiWallet3Line },
  { to: '/admin/settings', label: 'Settings', desktopLabel: 'Settings', icon: RiSettings3Line },
];

const desktopWorkspaceNav = navItems.filter((item) => item.to !== '/admin/settings');
const desktopSystemNav = navItems.filter((item) => item.to === '/admin/settings');
const mobileDockItems = navItems.filter((item) => item.to !== '/admin/settings');

const ADMIN_PAGE_TITLES: Record<string, string> = {
  '/admin': 'Overview',
  '/admin/orders': 'Orders',
  '/admin/products': 'Products',
  '/admin/customers': 'Customers',
  '/admin/payments': 'Payments & Ledger',
  '/admin/settings': 'Settings',
};

export function AdminLayout() {
  useAppManifest('admin');
  const { user, logout, theme, toggleTheme } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    warmRoleRoutes('SUPER_ADMIN');
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    mainRef.current?.scrollTo({ top: 0, behavior: 'auto' });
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
      {/* Desktop 248px Precision Sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col border-r border-border-default bg-[var(--fintech-surface)] px-3.5 py-5 lg:flex">
        <div className="border-b border-border-default px-1.5 pb-4">
          <BrandLockup size="md" badge="Admin" />
        </div>

        <nav className="flex-1 overflow-y-auto pt-4" aria-label="Admin navigation">
          <p className="px-2.5 pb-1.5 text-[11px] font-semibold text-text-tertiary">Workspace</p>
          <div className="space-y-0.5">
            {desktopWorkspaceNav.map(({ to, desktopLabel, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onPointerDown={() => prefetchRoute(to)}
                onMouseEnter={() => prefetchRoute(to)}
                className={({ isActive }) =>
                  cx(
                    'flex h-9 touch-manipulation items-center gap-2.5 rounded-[10px] px-2.5 text-[13.5px] font-medium transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus',
                    isActive
                      ? 'fintech-black-card text-white font-semibold shadow-xs'
                      : 'text-text-secondary hover:bg-[var(--fintech-surface-soft)] hover:text-text-primary',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{desktopLabel}</span>
              </NavLink>
            ))}
          </div>

          <p className="px-2.5 pt-5 pb-1.5 text-[11px] font-semibold text-text-tertiary">System</p>
          <div className="space-y-0.5">
            {desktopSystemNav.map(({ to, desktopLabel, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onPointerDown={() => prefetchRoute(to)}
                onMouseEnter={() => prefetchRoute(to)}
                className={({ isActive }) =>
                  cx(
                    'flex h-9 touch-manipulation items-center gap-2.5 rounded-[10px] px-2.5 text-[13.5px] font-medium transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus',
                    isActive
                      ? 'fintech-black-card text-white font-semibold shadow-xs'
                      : 'text-text-secondary hover:bg-[var(--fintech-surface-soft)] hover:text-text-primary',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{desktopLabel}</span>
              </NavLink>
            ))}
          </div>
        </nav>

        <div className="border-t border-border-default pt-3">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--fintech-surface-soft)] px-2.5 py-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar size="sm" initials={(user?.name || 'AD').slice(0, 2).toUpperCase()} />
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-semibold text-text-primary">{user?.name}</p>
                <p className="doc-code truncate text-[11px] text-text-tertiary">
                  @{user?.username}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-[var(--fintech-surface)] hover:text-text-primary cursor-pointer"
            >
              <RiLogoutBoxRLine className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile PWA Header with Admin badge + 3-dot menu (Settings + Dark mode) */}
      <header className="pt-safe z-30 shrink-0 bg-[var(--fintech-canvas)] lg:hidden">
        <div className="app-gutter flex min-h-[52px] items-center justify-between gap-3 pb-2">
          <BrandLockup size="sm" />
          <div className="relative flex shrink-0 items-center gap-2" ref={menuRef}>
            <span className="rounded-full bg-[var(--fintech-surface)] px-3 py-1 text-caption-1-semibold text-text-secondary shadow-xs">
              Admin
            </span>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--fintech-surface)] text-text-primary shadow-xs transition-opacity active:opacity-80 cursor-pointer"
              aria-label="Open menu"
              aria-expanded={menuOpen}
            >
              <RiMore2Fill className="h-5 w-5" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="animate-page absolute right-0 top-12 z-50 w-52 rounded-2xl border border-black/[0.06] bg-[var(--fintech-surface)] p-1.5 shadow-xl dark:border-white/[0.1]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onPointerDown={() => prefetchRoute('/admin/settings')}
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
        {/* Desktop Editorial Topbar */}
        <header className="sticky top-0 z-20 hidden h-[60px] items-center justify-between gap-4 border-b border-border-default bg-[var(--fintech-canvas)]/90 px-7 backdrop-blur-md lg:flex">
          <div className="flex items-center gap-3">
            <h1 className="text-[18px] font-semibold tracking-[-0.02em] text-text-primary">
              {ADMIN_PAGE_TITLES[location.pathname] ?? 'Overview'}
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border-default bg-[var(--fintech-surface)] px-2.5 py-0.5 text-[11.5px] font-medium text-text-secondary">
              <span className="h-1.5 w-1.5 rounded-full bg-status-lime-text" />
              Live sync
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/admin/orders')}
              className="flex h-9 w-64 items-center justify-between rounded-[10px] border border-border-default bg-[var(--fintech-surface)] px-3 text-[13px] text-text-tertiary transition-colors hover:border-border-strong hover:text-text-primary cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <RiSearchLine className="h-3.5 w-3.5" />
                <span>Search orders or clients</span>
              </span>
              <span className="rounded border border-border-default bg-[var(--fintech-surface-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-text-tertiary">
                /
              </span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              title="Toggle theme"
              className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-border-default bg-[var(--fintech-surface)] text-text-secondary transition-colors hover:text-text-primary cursor-pointer"
            >
              <RiContrast2Line className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin/orders')}
              className="flex h-9 items-center gap-1.5 rounded-[10px] border border-border-default bg-[var(--fintech-surface)] px-3 text-[13px] font-medium text-text-primary transition-colors hover:bg-[var(--fintech-surface-soft)] cursor-pointer"
            >
              <RiFileList3Line className="h-3.5 w-3.5 text-text-secondary" />
              <span>Orders</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin/payments')}
              className="fintech-black-card flex h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
            >
              <RiAddLine className="h-4 w-4" />
              <span>Record Payment</span>
            </button>
          </div>
        </header>

        <main
          ref={mainRef}
          className="app-gutter pwa-main-scroll smooth-scroll mx-auto w-full max-w-[1440px] flex-1 overflow-y-auto overscroll-y-none lg:overflow-visible"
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
