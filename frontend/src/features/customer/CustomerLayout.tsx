import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Home,
  Package,
  ClipboardList,
  User,
  ShoppingCart,
  Bell,
  LogOut,
  Moon,
  Sun,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { BrandLockup } from '../../components/BrandLogo';
import { useAppManifest } from '../../lib/useAppManifest';
import { isIosDevice, isStandalonePwa } from '../../lib/push';

const navItems = [
  { to: '/customer', label: 'Home', icon: Home, end: true },
  { to: '/customer/products', label: 'Products', icon: Package },
  { to: '/customer/orders', label: 'Orders', icon: ClipboardList },
  { to: '/customer/profile', label: 'Account', icon: User },
];

export function CustomerLayout() {
  useAppManifest('customer');
  const { user, cart, logout, theme, toggleTheme } = useApp();
  const navigate = useNavigate();
  const cartCount = cart.length;
  const isIosStandalone = isIosDevice() && isStandalonePwa();

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[var(--bg-grouped)] lg:h-auto lg:min-h-dvh lg:flex-row lg:overflow-visible">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col sticky top-0 h-dvh border-r border-[var(--separator)] bg-[var(--bg-grouped)] px-4 py-6">
        <div className="mb-8 px-1">
          <BrandLockup size="md" />
        </div>

        <nav className="flex-1 space-y-1" aria-label="Customer navigation">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex h-11 items-center gap-3 rounded-full px-4 text-[14px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  isActive
                    ? 'bg-[var(--accent-fill)] text-[var(--accent-fg)]'
                    : 'text-[var(--label-2)] hover:bg-[var(--bg-cell)] hover:text-[var(--label)]'
                }`
              }
            >
              <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.7} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="space-y-2 border-t border-[var(--separator)] pt-4">
          <button
            onClick={() => navigate('/customer/products?cart=open')}
            className="flex h-11 w-full items-center justify-between rounded-full bg-[var(--bg-cell)] px-4 text-[13px] font-medium text-[var(--label)] transition-colors hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <ShoppingCart className="h-4 w-4 text-[var(--label-2)]" strokeWidth={1.7} />
              Cart
            </span>
            <span className="doc-code text-[12px] text-[var(--label-2)]">{cartCount}</span>
          </button>

          <button
            onClick={toggleTheme}
            className="flex h-10 w-full items-center gap-3 rounded-full px-4 text-[13px] font-medium text-[var(--label-2)] transition-colors hover:bg-[var(--bg-cell)] hover:text-[var(--label)] cursor-pointer"
          >
            {theme === 'light' ? (
              <Moon className="h-4 w-4" strokeWidth={1.7} />
            ) : (
              <Sun className="h-4 w-4" strokeWidth={1.7} />
            )}
            <span>{theme === 'light' ? 'Dark theme' : 'Light theme'}</span>
          </button>

          <div className="px-4 pt-2">
            <p className="truncate text-[13px] font-semibold text-[var(--label)]">
              {user?.companyName || user?.name}
            </p>
            <p className="doc-code truncate text-[12px] text-[var(--label-muted)]">
              {user?.customerCode || user?.mobile}
            </p>
          </div>

          <button
            onClick={logout}
            className="flex h-10 w-full items-center gap-3 rounded-full px-4 text-[13px] font-medium text-[var(--status-red)] transition-colors hover:bg-[var(--status-red-bg)] cursor-pointer"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.7} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile PWA Header — fixed flex sibling so iOS never scrolls it under the Dynamic Island */}
      <header
        className={`mobile-app-header z-30 shrink-0 border-b border-[var(--separator)] bg-[var(--bg-grouped)] lg:hidden ${
          isIosStandalone ? 'pwa-ios-header' : 'pt-safe'
        }`}
      >
        <div className="flex h-16 items-center justify-between gap-3 px-4">
          <BrandLockup size="sm" />
          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => navigate('/customer/profile?tab=notifications')}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-cell)] text-[var(--label)] transition-colors hover:bg-[var(--bg-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer"
              aria-label="Open notifications"
            >
              <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} />
            </button>
            <button
              onClick={() => navigate('/customer/products?cart=open')}
              className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-cell)] text-[var(--label)] transition-colors hover:bg-[var(--bg-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer"
              aria-label={`Open cart (${cartCount} items)`}
            >
              <ShoppingCart className="h-[18px] w-[18px]" strokeWidth={1.75} />
              {cartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--status-red)] px-1 text-[11px] font-semibold text-white tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 overflow-y-auto overscroll-y-contain px-4 pt-4 pb-28 lg:overflow-visible lg:px-8 lg:py-8 lg:pb-10">
        <Outlet />
      </main>

      {/* Floating Pill Mobile Bottom Navigation with soft bottom fade veil */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center bg-gradient-to-t from-[var(--bg-grouped)] via-[var(--bg-grouped)]/90 to-transparent px-4 pt-6 pb-safe lg:hidden">
        <nav
          aria-label="Mobile navigation"
          className="pointer-events-auto flex items-center gap-1 rounded-full border border-[var(--separator)] bg-[var(--bg-grouped)] p-1.5 shadow-[var(--shadow-dock)]"
        >
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex h-11 items-center justify-center gap-1.5 rounded-full text-[13px] font-medium transition-colors duration-150 ${
                  isActive
                    ? 'bg-[var(--accent-fill)] px-4 text-[var(--accent-fg)]'
                    : 'w-11 text-[var(--label-2)] hover:text-[var(--label)]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
                  {isActive && <span>{label}</span>}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
