import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiBox3Line,
  RiFileList3Line,
  RiHome4Line,
  RiLogoutBoxRLine,
  RiMoonLine,
  RiMore2Fill,
  RiNotification3Line,
  RiShoppingCart2Line,
  RiSunLine,
  RiUser3Line,
  RiWallet3Line,
} from '@remixicon/react';
import { useApp } from '@/contexts/AppContext';
import { BrandLockup, BrandLogo } from '@/components/BrandLogo';
import { Avatar } from '@/components/base/avatar/avatar';
import { MobileDock } from '@/components/MobileDock';
import { PullToRefresh } from '@/components/PullToRefresh';
import { prefetchRoute, warmRoleRoutes } from '@/lib/cache';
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
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const cartCount = cart.length;

  useEffect(() => {
    warmRoleRoutes('CUSTOMER');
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
      {/* Desktop Collapsible Precision Rail */}
      <aside
        className={cx(
          'sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border-default bg-[var(--fintech-surface)] py-5 transition-[width,padding] duration-200 ease-out lg:flex',
          collapsed ? 'w-[74px] px-2.5' : 'w-[236px] px-3.5',
        )}
      >
        <div
          className={cx(
            'flex items-center border-b border-border-default pb-4',
            collapsed ? 'justify-center px-0' : 'justify-between gap-2 px-1',
          )}
        >
          {collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="flex items-center justify-center rounded-xl transition-opacity hover:opacity-85 cursor-pointer"
            >
              <BrandLogo className="h-8 w-8" />
            </button>
          ) : (
            <>
              <BrandLockup size="md" />
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border-default bg-[var(--fintech-surface-soft)] text-text-secondary transition-colors hover:text-text-primary cursor-pointer"
              >
                <RiArrowLeftSLine className="h-4 w-4" />
              </button>
            </>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto pt-4" aria-label="Customer navigation">
          {!collapsed && (
            <p className="px-2.5 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-text-tertiary">
              Portal
            </p>
          )}
          <div className="space-y-1">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                title={collapsed ? label : undefined}
                onPointerDown={() => prefetchRoute(to)}
                onMouseEnter={() => prefetchRoute(to)}
                className={({ isActive }) =>
                  cx(
                    'flex h-9 touch-manipulation items-center rounded-[10px] text-[13.5px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus',
                    collapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5',
                    isActive
                      ? 'fintech-black-card text-white font-semibold shadow-xs'
                      : 'text-text-secondary hover:bg-[var(--fintech-surface-soft)] hover:text-text-primary',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{label}</span>}
              </NavLink>
            ))}
          </div>
        </nav>

        <div className="space-y-2 border-t border-border-default pt-3">
          {collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="flex h-9 w-full items-center justify-center rounded-[10px] border border-border-default bg-[var(--fintech-surface-soft)] text-text-secondary transition-colors hover:text-text-primary cursor-pointer"
            >
              <RiArrowRightSLine className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate('/customer/products?cart=open')}
            title={collapsed ? `View Cart (${cartCount})` : undefined}
            aria-label={`Open cart (${cartCount} items)`}
            className={cx(
              'fintech-black-card flex h-9 w-full items-center rounded-[10px] text-[13px] font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer',
              collapsed ? 'justify-center px-0' : 'justify-between px-3',
            )}
          >
            <span className="flex items-center gap-2">
              <RiShoppingCart2Line className="h-4 w-4 shrink-0" />
              {!collapsed && <span>View Cart</span>}
            </span>
            {!collapsed && (
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to Light mode' : 'Switch to Dark mode'}
            aria-label="Toggle theme"
            className={cx(
              'flex h-9 w-full items-center rounded-[10px] border border-border-default bg-[var(--fintech-surface-soft)] text-[12.5px] font-medium text-text-primary transition-colors hover:opacity-85 cursor-pointer',
              collapsed ? 'justify-center px-0' : 'justify-between px-2.5',
            )}
          >
            <span className="flex items-center gap-2">
              {theme === 'dark' ? (
                <RiMoonLine className="h-4 w-4 shrink-0 text-text-secondary" />
              ) : (
                <RiSunLine className="h-4 w-4 shrink-0 text-text-secondary" />
              )}
              {!collapsed && <span>{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>}
            </span>
          </button>

          <div
            className={cx(
              'flex items-center rounded-xl bg-[var(--fintech-surface-soft)]',
              collapsed ? 'justify-center p-1.5' : 'justify-between gap-2 px-2.5 py-2',
            )}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar
                size="sm"
                initials={(user?.companyName || user?.name || 'KE').slice(0, 2).toUpperCase()}
              />
              {!collapsed && (
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-semibold text-text-primary">
                    {user?.companyName || user?.name}
                  </p>
                  <p className="truncate text-[11px] text-text-tertiary tabular-nums">
                    {user?.mobile || user?.name}
                  </p>
                </div>
              )}
            </div>
            {!collapsed && (
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                aria-label="Sign out"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-[var(--fintech-surface)] hover:text-text-primary cursor-pointer"
              >
                <RiLogoutBoxRLine className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile PWA Header: Cart button directly before 3-dot menu */}
      <header className="pt-safe z-30 shrink-0 bg-[var(--fintech-canvas)] lg:hidden">
        <div className="app-gutter flex min-h-[52px] items-center justify-between gap-3 pb-2">
          <BrandLockup size="sm" />
          <div className="relative flex shrink-0 items-center gap-2" ref={menuRef}>
            <button
              type="button"
              onPointerDown={() => prefetchRoute('/customer/products')}
              onClick={() => {
                setMenuOpen(false);
                navigate('/customer/products?cart=open');
              }}
              className="relative flex h-11 w-11 items-center justify-center rounded-full border border-border-default bg-[var(--fintech-surface)] text-text-primary shadow-xs transition-opacity active:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer"
              aria-label={cartCount > 0 ? `Open cart (${cartCount} items)` : 'Open cart'}
            >
              <RiShoppingCart2Line className="h-5 w-5" />
              {cartCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-text-primary px-1 text-[10px] font-bold leading-none text-[var(--fintech-canvas)] ring-2 ring-[var(--fintech-canvas)] tabular-nums">
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="relative flex h-11 w-11 items-center justify-center rounded-full border border-border-default bg-[var(--fintech-surface)] text-text-primary shadow-xs transition-opacity active:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer"
              aria-label="Open menu"
              aria-expanded={menuOpen}
            >
              <RiMore2Fill className="h-5 w-5" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="animate-page absolute right-0 top-12 z-50 w-56 rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-1.5 shadow-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  onPointerDown={() => prefetchRoute('/customer/profile')}
                  onClick={() => {
                    setMenuOpen(false);
                    navigate('/customer/profile?tab=notifications');
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-body-medium text-text-primary transition-colors hover:bg-[var(--fintech-surface-soft)] cursor-pointer"
                >
                  <RiNotification3Line className="h-4 w-4 text-text-secondary" />
                  <span>Notifications</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onPointerDown={() => prefetchRoute('/customer/profile')}
                  onClick={() => {
                    setMenuOpen(false);
                    navigate('/customer/profile');
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-body-medium text-text-primary transition-colors hover:bg-[var(--fintech-surface-soft)] cursor-pointer"
                >
                  <RiUser3Line className="h-4 w-4 text-text-secondary" />
                  <span>Account &amp; Profile</span>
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

      {/* Main Full-Width Column (Headers render natively inside each page) */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden lg:overflow-visible">
        <main
          ref={mainRef}
          className="app-gutter pwa-main-scroll smooth-scroll w-full flex-1 overflow-y-auto overscroll-y-none lg:overflow-visible"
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
