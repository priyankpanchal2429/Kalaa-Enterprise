import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Home,
  Package,
  ClipboardList,
  Wallet,
  User,
  ShoppingCart,
  Bell,
  LogOut,
  Moon,
  Sun,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

const navItems = [
  { to: '/customer', label: 'Home', icon: Home, end: true },
  { to: '/customer/products', label: 'Products', icon: Package },
  { to: '/customer/orders', label: 'Orders', icon: ClipboardList },
  { to: '/customer/payments', label: 'Payments', icon: Wallet },
  { to: '/customer/profile', label: 'Profile', icon: User },
];

export function CustomerLayout() {
  const { user, cart, logout, theme, toggleTheme } = useApp();
  const navigate = useNavigate();
  const cartCount = cart.length;

  return (
    <div className="min-h-dvh bg-[var(--bg-grouped)] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col sticky top-0 h-dvh border-r border-[var(--separator)] bg-[var(--bg-cell)] px-4 py-6">
        <div className="mb-8 flex items-center gap-3 px-2">
          <img
            src="/icon-192.png"
            alt="Kalaa Enterprise"
            className="h-9 w-9 shrink-0 rounded-[var(--radius-sm)] bg-white object-cover shadow-[var(--shadow-card)]"
          />
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold leading-tight text-[var(--label)]">
              Kalaa Enterprise
            </p>
            <p className="truncate text-[12px] text-[var(--label-2)]">Customer portal</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1" aria-label="Customer navigation">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex h-10 items-center gap-3 rounded-[var(--radius-sm)] px-3 text-[14px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  isActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'text-[var(--label-2)] hover:bg-[var(--fill-2)] hover:text-[var(--label)]'
                }`
              }
            >
              <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.6} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="space-y-2 border-t border-[var(--separator)] pt-4">
          <button
            onClick={() => navigate('/customer/products?cart=open')}
            className="flex h-10 w-full items-center justify-between rounded-[var(--radius-sm)] bg-[var(--fill-2)] px-3 text-[13px] font-medium text-[var(--label)] transition-colors hover:bg-[var(--fill-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <ShoppingCart className="h-4 w-4 text-[var(--label-2)]" strokeWidth={1.6} />
              Cart
            </span>
            <span className="doc-code text-[12px] text-[var(--label-2)]">{cartCount}</span>
          </button>

          <button
            onClick={toggleTheme}
            className="flex h-9 w-full items-center gap-3 rounded-[var(--radius-sm)] px-3 text-[13px] font-medium text-[var(--label-2)] transition-colors hover:bg-[var(--fill-2)] hover:text-[var(--label)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer"
          >
            {theme === 'light' ? (
              <Moon className="h-4 w-4" strokeWidth={1.6} />
            ) : (
              <Sun className="h-4 w-4" strokeWidth={1.6} />
            )}
            <span>{theme === 'light' ? 'Dark theme' : 'Light theme'}</span>
          </button>

          <div className="px-3 pt-2">
            <p className="truncate text-[13px] font-medium text-[var(--label)]">
              {user?.companyName || user?.name}
            </p>
            <p className="doc-code truncate text-[12px] text-[var(--label-muted)]">
              {user?.customerCode || user?.mobile}
            </p>
          </div>

          <button
            onClick={logout}
            className="flex h-9 w-full items-center gap-3 rounded-[var(--radius-sm)] px-3 text-[13px] font-medium text-[var(--status-red)] transition-colors hover:bg-[var(--status-red-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--status-red)] cursor-pointer"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.6} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile PWA Header */}
      <header className="glass-bar sticky top-0 z-30 border-b border-[var(--separator)] pt-safe lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-[var(--label-2)]">Kalaa Enterprise</p>
            <p className="truncate text-[15px] font-semibold leading-tight text-[var(--label)]">
              {user?.companyName || user?.name}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/customer/profile?tab=notifications')}
              className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--fill-2)] text-[var(--label)] transition-colors hover:bg-[var(--fill-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer"
              aria-label="Open notifications"
            >
              <Bell className="h-[18px] w-[18px]" strokeWidth={1.6} />
            </button>
            <button
              onClick={() => navigate('/customer/products?cart=open')}
              className="relative flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent-soft)] text-[var(--accent-text)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer"
              aria-label={`Open cart (${cartCount} items)`}
            >
              <ShoppingCart className="h-[18px] w-[18px]" strokeWidth={1.6} />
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
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-24 lg:px-8 lg:py-8 lg:pb-8">
        <Outlet />
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        className="glass-bar fixed inset-x-0 bottom-0 z-30 border-t border-[var(--separator)] pb-safe lg:hidden"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-[var(--accent-text)]' : 'text-[var(--label-2)]'
                }`
              }
            >
              <Icon className="h-5 w-5" strokeWidth={1.6} />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
