import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Sun, Moon, CheckCircle2, Package, Wallet, ClipboardList } from 'lucide-react';
import { Button, Card, Input } from '../../components/ui';
import { apiRequest, ApiError } from '../../lib/api';
import { useApp, type AuthUser } from '../../contexts/AppContext';

export function WelcomeAuthPage({
  defaultMode = 'customer-login',
}: {
  defaultMode?: 'customer-login' | 'register' | 'admin-login';
}) {
  const [mode, setMode] = useState<'customer-login' | 'register' | 'admin-login' | 'registered'>(
    defaultMode,
  );
  const { setSession, toast, theme, toggleTheme } = useApp();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [needsTotp, setNeedsTotp] = useState(false);

  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [mobile, setMobile] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');

  const handleCustomerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest<{ accessToken: string; user: AuthUser }>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ mobile, password }),
      });
      setSession(data.accessToken, data.user);
      navigate('/customer', { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await apiRequest('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, companyName, mobile, password }),
      });
      setMode('registered');
      toast('Registration submitted for approval', 'success');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest<{ accessToken: string; user: AuthUser }>(
        '/api/v1/auth/admin/login',
        {
          method: 'POST',
          body: JSON.stringify({ username, password, ...(needsTotp ? { totpCode } : {}) }),
        },
      );
      setSession(data.accessToken, data.user);
      navigate('/admin', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'TOTP_REQUIRED') {
        setNeedsTotp(true);
        setError('Enter the 6-digit code from your authenticator app');
      } else {
        setError((err as Error).message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-grouped)] lg:grid lg:grid-cols-2">
      {/* Desktop Brand Column */}
      <aside className="hidden lg:flex lg:flex-col lg:justify-between border-r border-[var(--separator)] bg-[var(--bg-cell)] p-12">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-fill)] text-[18px] font-semibold text-white">
            K
          </div>
          <span className="text-[16px] font-semibold text-[var(--label)]">Kalaa Enterprise</span>
        </div>

        <div className="max-w-md space-y-8">
          <div className="space-y-3">
            <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.02em] text-[var(--label)]">
              Wholesale ordering and account ledger in one place
            </h1>
            <p className="text-[15px] leading-relaxed text-[var(--label-2)]">
              Browse active stock, place repeat orders, track partial deliveries, and view verified
              invoices and balances in Indian rupees.
            </p>
          </div>

          <div className="space-y-4 border-t border-[var(--separator)] pt-6">
            <div className="flex items-start gap-3">
              <Package className="mt-0.5 h-5 w-5 shrink-0 text-[var(--label-2)]" strokeWidth={1.6} />
              <div>
                <p className="text-[14px] font-medium text-[var(--label)]">Live wholesale catalogue</p>
                <p className="text-[13px] text-[var(--label-2)]">Variants, minimum quantities, and admin-controlled rates</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ClipboardList className="mt-0.5 h-5 w-5 shrink-0 text-[var(--label-2)]" strokeWidth={1.6} />
              <div>
                <p className="text-[14px] font-medium text-[var(--label)]">Order and delivery tracking</p>
                <p className="text-[13px] text-[var(--label-2)]">Real-time status updates and partial dispatch records</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-[var(--label-2)]" strokeWidth={1.6} />
              <div>
                <p className="text-[14px] font-medium text-[var(--label)]">Read-only payment ledger</p>
                <p className="text-[13px] text-[var(--label-2)]">Downloadable GST invoices and auditable balance history</p>
              </div>
            </div>
          </div>
        </div>

        <p className="doc-code text-[12px] text-[var(--label-muted)]">INR · Kalaa Enterprise</p>
      </aside>

      {/* Auth Form Column */}
      <div className="flex min-h-dvh flex-col px-4 py-6 pt-safe pb-safe lg:px-12">
        <div className="mx-auto flex w-full max-w-md justify-end">
          <button
            onClick={toggleTheme}
            className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--bg-cell)] text-[var(--label-2)] shadow-[var(--shadow-card)] transition-colors hover:bg-[var(--fill-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer"
            aria-label="Toggle color theme"
          >
            {theme === 'light' ? (
              <Moon className="h-[18px] w-[18px]" strokeWidth={1.6} />
            ) : (
              <Sun className="h-[18px] w-[18px]" strokeWidth={1.6} />
            )}
          </button>
        </div>

        <div className="mx-auto my-auto w-full max-w-md py-6">
          {/* Mobile Brand Header */}
          <div className="mb-8 text-center lg:hidden">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-fill)] text-[22px] font-semibold text-white">
              K
            </div>
            <h1 className="text-[22px] font-semibold text-[var(--label)]">Kalaa Enterprise</h1>
            <p className="mt-1 text-[14px] text-[var(--label-2)]">Wholesale supply and ordering</p>
          </div>

          {mode === 'registered' ? (
            <Card className="p-6 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[var(--status-green)]" strokeWidth={1.6} />
              <h2 className="mt-3 text-[18px] font-semibold">Registration submitted</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-[var(--label-2)]">
                Your account for <strong className="font-medium text-[var(--label)]">{companyName}</strong> is pending approval by Kalaa Enterprise. Once approved, sign in with your mobile number and password.
              </p>
              <Button
                className="mt-6 w-full"
                onClick={() => {
                  setPassword('');
                  setConfirmPassword('');
                  setMode('customer-login');
                }}
              >
                Back to sign in
              </Button>
            </Card>
          ) : (
            <Card className="p-6">
              <div className="mb-6 grid grid-cols-2 rounded-[var(--radius-md)] bg-[var(--fill-2)] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('customer-login');
                  }}
                  className={`h-9 rounded-[var(--radius-sm)] text-[14px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer ${
                    mode === 'customer-login'
                      ? 'bg-[var(--bg-cell)] text-[var(--label)] shadow-sm'
                      : 'text-[var(--label-2)] hover:text-[var(--label)]'
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('register');
                  }}
                  className={`h-9 rounded-[var(--radius-sm)] text-[14px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] cursor-pointer ${
                    mode === 'register'
                      ? 'bg-[var(--bg-cell)] text-[var(--label)] shadow-sm'
                      : 'text-[var(--label-2)] hover:text-[var(--label)]'
                  }`}
                >
                  Register
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-4 rounded-[var(--radius-sm)] bg-[var(--status-red-bg)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--status-red)]"
                >
                  {error}
                </div>
              )}

              {mode === 'customer-login' && (
                <form onSubmit={handleCustomerLogin} className="space-y-4">
                  <Input
                    label="Mobile number"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    placeholder="10-digit mobile number"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    required
                  />
                  <Input
                    label="Password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <Button type="submit" loading={loading} className="w-full" size="lg">
                    Sign in
                  </Button>
                </form>
              )}

              {mode === 'register' && (
                <form onSubmit={handleRegister} className="space-y-4">
                  <Input
                    label="Full name"
                    autoComplete="name"
                    placeholder="Your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                  <Input
                    label="Company or shop name"
                    autoComplete="organization"
                    placeholder="Business name"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    required
                  />
                  <Input
                    label="Mobile number"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    placeholder="10-digit Indian mobile"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    required
                  />
                  <Input
                    label="Password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Min 8 chars, letter and number"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <Input
                    label="Confirm password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Re-enter password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                  <p className="text-[12px] leading-relaxed text-[var(--label-2)]">
                    Admin approval is required before sign in is enabled. Profile details can only be
                    updated by Kalaa Enterprise after registration.
                  </p>
                  <Button type="submit" loading={loading} className="w-full" size="lg">
                    Submit registration
                  </Button>
                </form>
              )}

              {mode === 'admin-login' && (
                <form onSubmit={handleAdminLogin} className="space-y-4">
                  <div className="flex items-center gap-2 text-[14px] font-medium text-[var(--accent-text)]">
                    <ShieldCheck className="h-4 w-4" strokeWidth={1.6} />
                    <span>Admin sign in</span>
                  </div>
                  <Input
                    label="Admin username"
                    type="text"
                    autoComplete="username"
                    placeholder="Enter username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                  <Input
                    label="Password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  {needsTotp && (
                    <Input
                      label="Authenticator code"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="6-digit code"
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value)}
                      required
                    />
                  )}
                  <Button type="submit" loading={loading} className="w-full" size="lg">
                    Sign in to admin
                  </Button>
                </form>
              )}
            </Card>
          )}

          {mode !== 'registered' && (
            <div className="mt-6 text-center">
              {mode === 'admin-login' ? (
                <button
                  onClick={() => {
                    setError('');
                    setMode('customer-login');
                  }}
                  className="text-[13px] font-medium text-[var(--accent-text)] transition-opacity hover:opacity-80 cursor-pointer"
                >
                  Customer sign in
                </button>
              ) : (
                <button
                  onClick={() => {
                    setError('');
                    setMode('admin-login');
                  }}
                  className="text-[13px] font-medium text-[var(--label-2)] transition-colors hover:text-[var(--accent-text)] cursor-pointer"
                >
                  Admin sign in
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
