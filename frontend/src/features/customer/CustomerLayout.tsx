import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  RiAddLine,
  RiBox3Line,
  RiContrast2Line,
  RiFileList3Line,
  RiHome4Line,
  RiLogoutBoxRLine,
  RiMoonLine,
  RiMore2Fill,
  RiNotification3Line,
  RiSearchLine,
  RiShoppingCart2Line,
  RiSunLine,
  RiUser3Line,
  RiWallet3Line,
} from '@remixicon/react';
import { useApp } from '@/contexts/AppContext';
import { BrandLockup } from '@/components/BrandLogo';
import { Counter } from '@/components/base/badges/counter';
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

const CUSTOMER_PAGE_TITLES: Record<string, string> = {
  '/customer': 'Account Overview',
  '/customer/products': 'Wholesale Catalogue',
  '/customer/orders': 'My Orders',
  '/customer/payments': 'Ledger & Invoices',
  '/customer/profile': 'Account',
};

export function CustomerLayout() {
  useAppManifest('customer');
  const { user, cart, logout, theme, toggleTheme } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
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
      {/* Desktop 248px Precision Sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col border-r border-border-default bg-[var(--fintech-surface)] px-3.5 py-5 lg:flex">
        <div className="border-b border-border-default px-1.5 pb-4">
          <BrandLockup size="md" />
        </div>

        <nav className="flex-1 overflow-y-auto pt-4" aria-label="Customer navigation">
          <p className="px-2.5 pb-1.5 text-[11px] font-semibold text-text-tertiary">Portal</p>
          <div className="space-y-0.5">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onPointerDown={() => prefetchRoute(to)}
                onMouseEnter={() => prefetchRoute(to)}
                className={({ isActive }) =>
                  cx(
                    'flex h-9 touch-manipulation items-center justify-between rounded-[10px] px-2.5 text-[13.5px] font-medium transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus',
                    isActive
                      ? 'fintech-black-card text-white font-semibold shadow-xs'
                      : 'text-text-secondary hover:bg-[var(--fintech-surface-soft)] hover:text-text-primary',
                  )
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </span>
              </NavLink>
            ))}
          </div>
        </nav>

        <div className="space-y-2.5 border-t border-border-default pt-3">
          <button
            type="button"
            onClick={() => navigate('/customer/products?cart=open')}
            className="fintech-black-card flex h-9 w-full items-center justify-between rounded-[10px] px-3 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <RiShoppingCart2Line className="h-4 w-4" />
              View Cart
            </span>
            <span className="doc-code rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold text-white">
              {cartCount}
            </span>
          </button>

          <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--fintech-surface-soft)] px-2.5 py-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar
                size="sm"
                initials={(user?.companyName || user?.name || 'KE').slice(0, 2).toUpperCase()}
              />
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-semibold text-text-primary">
                  {user?.companyName || user?.name}
                </p>
                <p className="doc-code truncate text-[11px] text-text-tertiary">
                  {user?.customerCode || user?.mobile}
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

      {/* Mobile PWA Header: all top actions consolidated into 3-dot menu on right */}
      <header className="pt-safe z-30 shrink-0 bg-[var(--fintech-canvas)] lg:hidden">
        <div className="app-gutter flex min-h-[52px] items-center justify-between gap-3 pb-2">
          <BrandLockup size="sm" />
          <div className="relative flex shrink-0 items-center" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="relative flex h-11 w-11 items-center justify-center rounded-full bg-[var(--fintech-surface)] text-text-primary shadow-xs transition-opacity active:opacity-80 cursor-pointer"
              aria-label="Open menu"
              aria-expanded={menuOpen}
            >
              <RiMore2Fill className="h-5 w-5" />
              {cartCount > 0 && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-text-primary" />
              )}
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="animate-page absolute right-0 top-12 z-50 w-56 rounded-2xl border border-black/[0.06] bg-[var(--fintech-surface)] p-1.5 shadow-xl dark:border-white/[0.1]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onPointerDown={() => prefetchRoute('/customer/products')}
                  onClick={() => {
                    setMenuOpen(false);
                    navigate('/customer/products?cart=open');
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-body-medium text-text-primary transition-colors hover:bg-[var(--fintech-surface-soft)] cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <RiShoppingCart2Line className="h-4 w-4 text-text-secondary" />
                    <span>Cart</span>
                  </span>
                  <Counter color="neutral">{cartCount}</Counter>
                </button>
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

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden lg:overflow-visible">
        {/* Desktop Editorial Topbar */}
        <header className="sticky top-0 z-20 hidden h-[60px] items-center justify-between gap-4 border-b border-border-default bg-[var(--fintech-canvas)]/90 px-7 backdrop-blur-md lg:flex">
          <div className="flex items-center gap-3">
            <h1 className="text-[18px] font-semibold tracking-[-0.02em] text-text-primary">
              {location.pathname.startsWith('/customer/orders/')
                ? 'Order Details'
                : (CUSTOMER_PAGE_TITLES[location.pathname] ?? 'Account Overview')}
            </h1>
            {user?.customerCode && (
              <span className="doc-code rounded-full border border-border-default bg-[var(--fintech-surface)] px-2.5 py-0.5 text-[11.5px] font-medium text-text-secondary">
                {user.customerCode}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/customer/products')}
              className="flex h-9 w-64 items-center gap-2 rounded-[10px] border border-border-default bg-[var(--fintech-surface)] px-3 text-[13px] text-text-tertiary transition-colors hover:border-border-strong hover:text-text-primary cursor-pointer"
            >
              <RiSearchLine className="h-3.5 w-3.5" />
              <span>Search wholesale catalogue</span>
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
              onClick={() => navigate('/customer/profile?tab=notifications')}
              className="flex h-9 items-center gap-1.5 rounded-[10px] border border-border-default bg-[var(--fintech-surface)] px-3 text-[13px] font-medium text-text-primary transition-colors hover:bg-[var(--fintech-surface-soft)] cursor-pointer"
            >
              <RiNotification3Line className="h-3.5 w-3.5 text-text-secondary" />
              <span>Alerts</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/customer/products')}
              className="fintech-black-card flex h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
            >
              <RiAddLine className="h-4 w-4" />
              <span>New Order</span>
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

      <MobileDock items={navItems} ariaLabel="Mobile navigation" />
    </div>
  );
}
