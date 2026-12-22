import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './contexts/AppContext';
import { WelcomeAuthPage } from './features/auth/WelcomeAuthPage';
import { AdminLoginPage } from './features/auth/AdminLoginPage';
import { CustomerLayout } from './features/customer/CustomerLayout';
import {
  CustomerHomePage,
  CustomerOrdersPage,
  CustomerPaymentsPage,
  CustomerProductsPage,
  CustomerProfilePage,
} from './features/customer/CustomerPages';
import { CustomerOrderDetailPage } from './features/customer/CustomerOrderDetailPage';
import { AdminLayout } from './features/admin/AdminLayout';
import {
  AdminDashboardPage,
  AdminOrderDetailPage,
  AdminOrdersPage,
} from './features/admin/AdminDashboardOrders';
import { AdminCustomersPage, AdminProductsPage } from './features/admin/AdminCatalogCustomers';
import { AdminPaymentsPage, AdminSettingsPage } from './features/admin/AdminFinanceSettings';
import { PageLoader } from './components/ui';

function RequireRole({
  role,
  children,
}: {
  role: 'SUPER_ADMIN' | 'CUSTOMER';
  children: React.ReactNode;
}) {
  const { user, authLoading, serverWarming } = useApp();
  if (authLoading) {
    return (
      <PageLoader
        fullScreen
        label={serverWarming ? 'Waking up server… this may take a few seconds.' : undefined}
      />
    );
  }
  if (!user) return <Navigate to={role === 'SUPER_ADMIN' ? '/admin/login' : '/customer/login'} replace />;
  if (user.role !== role) {
    return <Navigate to={role === 'SUPER_ADMIN' ? '/admin/login' : '/customer/login'} replace />;
  }
  return <>{children}</>;
}

function RootRedirect() {
  const { user, authLoading, serverWarming } = useApp();
  if (authLoading) {
    return (
      <PageLoader
        fullScreen
        label={serverWarming ? 'Waking up server… this may take a few seconds.' : undefined}
      />
    );
  }
  if (user?.role === 'CUSTOMER') return <Navigate to="/customer" replace />;
  return <WelcomeAuthPage />;
}

function CustomerLoginRoute() {
  const { user, authLoading, serverWarming } = useApp();
  if (authLoading) {
    return (
      <PageLoader
        fullScreen
        label={serverWarming ? 'Waking up server… this may take a few seconds.' : undefined}
      />
    );
  }
  if (user?.role === 'CUSTOMER') return <Navigate to="/customer" replace />;
  return <WelcomeAuthPage />;
}

function AdminLoginRoute() {
  const { user, authLoading, serverWarming } = useApp();
  if (authLoading) {
    return (
      <PageLoader
        fullScreen
        label={serverWarming ? 'Waking up server… this may take a few seconds.' : undefined}
      />
    );
  }
  if (user?.role === 'SUPER_ADMIN') return <Navigate to="/admin" replace />;
  return <AdminLoginPage />;
}

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/register" element={<WelcomeAuthPage defaultMode="register" />} />
          <Route path="/customer/login" element={<CustomerLoginRoute />} />
          <Route path="/customer/register" element={<WelcomeAuthPage defaultMode="register" />} />
          <Route path="/admin/login" element={<AdminLoginRoute />} />

          {/* Customer Panel */}
          <Route
            path="/customer"
            element={
              <RequireRole role="CUSTOMER">
                <CustomerLayout />
              </RequireRole>
            }
          >
            <Route index element={<CustomerHomePage />} />
            <Route path="products" element={<CustomerProductsPage />} />
            <Route path="orders" element={<CustomerOrdersPage />} />
            <Route path="orders/:id" element={<CustomerOrderDetailPage />} />
            <Route path="payments" element={<CustomerPaymentsPage />} />
            <Route path="profile" element={<CustomerProfilePage />} />
          </Route>

          <Route path="/admin" element={<RequireRole role="SUPER_ADMIN"><AdminLayout /></RequireRole>}>
            <Route index element={<AdminDashboardPage />} />
            <Route path="orders" element={<AdminOrdersPage />} />
            <Route path="orders/:id" element={<AdminOrderDetailPage />} />
            <Route path="products" element={<AdminProductsPage />} />
            <Route path="customers" element={<AdminCustomersPage />} />
            <Route path="payments" element={<AdminPaymentsPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>

          <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
          <Route path="/customer/*" element={<Navigate to="/customer" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
export default App;
