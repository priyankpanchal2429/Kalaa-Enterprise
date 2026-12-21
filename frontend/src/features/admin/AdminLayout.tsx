import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  Package,
  Users,
  Wallet,
  Settings,
  LogOut,
  Moon,
  Sun,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { BrandLockup } from '../../components/BrandLogo';
import { useAppManifest } from '../../lib/useAppManifest';
import { isIosDevice, isStandalonePwa } from '../../lib/push';

const navItems = [
  { to: '/admin', label: 'Home', icon: LayoutDashboard, end: true },
  { to: '/admin/orders', label: 'Orders', icon: ClipboardList },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/customers', label: 'Clients', icon: Users },
  { to: '/admin/payments', label: 'Payments', icon: Wallet },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export function AdminLayout() {
  useAppManifest('admin');
  const { user, logout, theme, toggleTheme } = useApp();
  const isIosStandalone = isIosDevice() && isStandalonePwa();

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[var(--bg-grouped)] lg:h-auto lg:min-h-dvh lg:flex-row lg:overflow-visible">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col sticky top-0 h-dvh border-r border-[var(--separator)] bg-[var(--bg-grouped)] px-4 py-6">
        <div className="mb-8 px-1">
          <BrandLockup size="md" />
        </div>

        <nav className="flex-1 space-y-1" aria-label="Admin navigation">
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
              <span>{label === 'Home' ? 'Dashboard' : label === 'Clients' ? 'Customers' : label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="space-y-2 border-t border-[var(--separator)] pt-4">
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
            <p className="truncate text-[13px] font-semibold text-[var(--label)]">{user?.name}</p>
            <p className="doc-code truncate text-[12px] text-[var(--label-muted)]">
              @{user?.username}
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
        <div className="app-gutter flex min-h-[52px] items-center justify-between gap-3 py-2">
          <BrandLockup size="sm" badge="Admin" />
          <button
            onClick={toggleTheme}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-cell)] text-[var(--label)] transition-colors hover:bg-[var(--bg-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer"
            aria-label="Toggle color theme"
          >
            {theme === 'light' ? (
              <Moon className="h-[17px] w-[17px]" strokeWidth={1.75} />
            ) : (
              <Sun className="h-[17px] w-[17px]" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="app-gutter pwa-main-scroll mx-auto w-full max-w-7xl flex-1 overflow-y-auto overscroll-y-contain lg:overflow-visible">
        <Outlet />
      </main>

      {/* Floating Pill Mobile Bottom Navigation with clean bottom fade veil */}
      <div className="pwa-dock-veil pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center pb-safe lg:hidden">
        <nav
          aria-label="Admin mobile navigation"
          className="pointer-events-auto flex items-center gap-1 rounded-full border border-[var(--separator)] bg-[var(--bg-grouped)] p-1 shadow-[var(--shadow-dock)]"
        >
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex h-10 items-center justify-center gap-1.5 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors duration-150 ${
                  isActive
                    ? 'bg-[var(--accent-fill)] px-3.5 text-[var(--accent-fg)]'
                    : 'w-9 text-[var(--label-2)] hover:text-[var(--label)]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className="h-[17px] w-[17px] shrink-0" strokeWidth={1.75} />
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
