import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sun, Moon, CheckCircle2, Package, Wallet, ClipboardList } from 'lucide-react';
import { Button, Card, Input } from '../../components/ui';
import { apiRequest } from '../../lib/api';
import { useApp, type AuthUser } from '../../contexts/AppContext';

export function WelcomeAuthPage({
  defaultMode = 'customer-login',
}: {
  defaultMode?: 'customer-login' | 'register';
}) {
  const [mode, setMode] = useState<'customer-login' | 'register' | 'registered'>(defaultMode);
  const { setSession, toast, theme, toggleTheme } = useApp();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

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

  return (
    <div className="min-h-dvh bg-[var(--bg-grouped)] lg:grid lg:grid-cols-2">
      {/* Desktop Brand Column */}
      <aside className="hidden lg:flex lg:flex-col lg:justify-between border-r border-[var(--separator)] bg-[var(--bg-cell)] p-12">
        <div className="flex items-center gap-3">
          <img
            src="/icon-192.png"
            alt="Kalaa Enterprise"
            className="h-10 w-10 rounded-[var(--radius-md)] bg-white object-cover shadow-[var(--shadow-card)]"
          />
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
          <div className="mb-8 flex flex-col items-center text-center lg:hidden">
            <img
              src="/icon-192.png"
              alt="Kalaa Enterprise"
              className="mb-3 h-16 w-16 rounded-[var(--radius-lg)] bg-white object-cover shadow-[var(--shadow-card)]"
            />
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

            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
