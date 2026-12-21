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

const navItems = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/orders', label: 'Orders', icon: ClipboardList },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/payments', label: 'Payments', icon: Wallet },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export function AdminLayout() {
  const { user, logout, theme, toggleTheme } = useApp();

  return (
    <div className="min-h-dvh bg-[var(--bg-grouped)] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col border-r border-[var(--separator)] bg-[var(--bg-cell)] px-3 py-5 sticky top-0 h-dvh">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--accent-fill)] text-[17px] font-bold text-white">
            K
          </div>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-bold leading-tight">KALAA ENTERPRISE</p>
            <p className="text-[11px] font-medium text-[var(--label-2)]">Admin Console</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-[42px] items-center gap-2.5 rounded-[12px] px-3 text-[14px] font-semibold transition-colors ${
                  isActive
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'text-[var(--label-2)] hover:bg-[var(--fill-2)] hover:text-[var(--label)]'
                }`
              }
            >
              <Icon className="h-[18px] w-[18px]" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="space-y-2 border-t border-[var(--separator)] pt-4">
          <button
            onClick={toggleTheme}
            className="flex min-h-[40px] w-full items-center gap-2.5 rounded-[12px] px-3 text-[13px] font-medium text-[var(--label-2)] hover:bg-[var(--fill-2)] cursor-pointer"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            <span>{theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
          </button>
          <div className="px-3">
            <p className="truncate text-[13px] font-semibold">{user?.name}</p>
            <p className="truncate text-[11px] text-[var(--label-2)]">@{user?.username}</p>
          </div>
          <button
            onClick={logout}
            className="flex min-h-[40px] w-full items-center gap-2.5 rounded-[12px] px-3 text-[13px] font-semibold text-[var(--status-red)] hover:bg-[var(--status-red-bg)] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="glass-bar sticky top-0 z-30 border-b border-[var(--separator)] pt-safe lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--accent-text)]">
              Admin
            </p>
            <p className="text-[15px] font-bold">Kalaa Enterprise</p>
          </div>
          <button
            onClick={toggleTheme}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--fill-2)] cursor-pointer"
            aria-label="Toggle theme"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-24 lg:px-8 lg:pb-8">
        <Outlet />
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="glass-bar fixed inset-x-0 bottom-0 z-30 border-t border-[var(--separator)] pb-safe lg:hidden">
        <div className="grid grid-cols-6">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                  isActive ? 'text-[var(--accent-text)]' : 'text-[var(--label-2)]'
                }`
              }
            >
              <Icon className="h-[20px] w-[20px]" strokeWidth={1.9} />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
