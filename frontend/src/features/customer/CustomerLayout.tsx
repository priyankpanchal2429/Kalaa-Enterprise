import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Home, Package, ClipboardList, Wallet, User, ShoppingCart, Bell } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

const navItems = [
  { to: '/customer', label: 'Home', icon: Home, end: true },
  { to: '/customer/products', label: 'Products', icon: Package },
  { to: '/customer/orders', label: 'My Orders', icon: ClipboardList },
  { to: '/customer/payments', label: 'Payments', icon: Wallet },
  { to: '/customer/profile', label: 'Profile', icon: User },
];

export function CustomerLayout() {
  const { user, cart } = useApp();
  const navigate = useNavigate();
  const cartCount = cart.reduce((sum, i) => sum + 1, 0);

  return (
    <div className="min-h-dvh bg-[var(--bg-grouped)] pb-24">
      <header className="glass-bar sticky top-0 z-30 border-b border-[var(--separator)] pt-safe">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--accent-text)]">
              Kalaa Enterprise
            </p>
            <p className="truncate text-[15px] font-semibold text-[var(--label)]">
              {user?.companyName || user?.name}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/customer/profile?tab=notifications')}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--fill-2)] text-[var(--label)] cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="h-[18px] w-[18px]" />
            </button>
            <button
              onClick={() => navigate('/customer/products?cart=open')}
              className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)] cursor-pointer"
              aria-label="Shopping cart"
            >
              <ShoppingCart className="h-[18px] w-[18px]" />
              {cartCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--status-red)] px-1 text-[11px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-4">
        <Outlet />
      </main>

      <nav className="glass-bar fixed inset-x-0 bottom-0 z-30 border-t border-[var(--separator)] pb-safe">
        <div className="mx-auto grid max-w-4xl grid-cols-5">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-[var(--accent-text)]' : 'text-[var(--label-2)]'
                }`
              }
            >
              <Icon className="h-[22px] w-[22px]" strokeWidth={1.9} />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
