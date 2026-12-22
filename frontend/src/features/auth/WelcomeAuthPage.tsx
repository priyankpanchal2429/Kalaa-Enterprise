import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RiBox3Line,
  RiCheckboxCircleLine,
  RiFileList3Line,
  RiWallet3Line,
} from '@remixicon/react';
import { Button, Card, Input, StatusDot } from '@/components/ui';
import { InstallAppBanner } from '@/components/AppInstallCard';
import { BrandLockup } from '@/components/BrandLogo';
import { ThemeToggle } from '@/components/application/theme/theme-toggle';
import { apiRequest } from '@/lib/api';
import { useApp, type AuthUser } from '@/contexts/AppContext';
import { useAppManifest } from '@/lib/useAppManifest';
import { cx } from '@/utils/cx';

export function WelcomeAuthPage({
  defaultMode = 'customer-login',
}: {
  defaultMode?: 'customer-login' | 'register';
}) {
  useAppManifest('customer');
  const [mode, setMode] = useState<'customer-login' | 'register' | 'registered'>(defaultMode);
  const [forgotOpen, setForgotOpen] = useState(false);
  const { setSession, toast } = useApp();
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
    <div className="min-h-dvh bg-[var(--fintech-canvas)] lg:grid lg:grid-cols-2">
      {/* Desktop Brand Column */}
      <aside className="hidden border-r border-border-default bg-[var(--fintech-surface)] p-12 lg:flex lg:flex-col lg:justify-between">
        <BrandLockup size="md" />

        <div className="max-w-md space-y-8">
          <div className="space-y-3">
            <h1 className="font-display text-[32px] font-light leading-[1.15] tracking-[-0.025em] text-text-primary">
              Wholesale ordering and account ledger in one place
            </h1>
            <p className="text-body-regular text-text-secondary">
              Browse active stock, place repeat orders, track partial deliveries, and view verified
              invoices and balances in Indian rupees.
            </p>
          </div>

          <div className="space-y-4 border-t border-separator-border pt-6">
            <div className="flex items-start gap-3">
              <RiBox3Line className="mt-0.5 h-5 w-5 shrink-0 text-foreground-icon-secondary" />
              <div>
                <p className="text-body-medium text-text-primary">Live wholesale catalogue</p>
                <p className="text-footnote-regular text-text-secondary">
                  Variants, minimum quantities, and admin-controlled rates
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <RiFileList3Line className="mt-0.5 h-5 w-5 shrink-0 text-foreground-icon-secondary" />
              <div>
                <p className="text-body-medium text-text-primary">Order and delivery tracking</p>
                <p className="text-footnote-regular text-text-secondary">
                  Real-time status updates and partial dispatch records
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <RiWallet3Line className="mt-0.5 h-5 w-5 shrink-0 text-foreground-icon-secondary" />
              <div>
                <p className="text-body-medium text-text-primary">Read-only payment ledger</p>
                <p className="text-footnote-regular text-text-secondary">
                  Downloadable GST invoices and auditable balance history
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="doc-code text-caption-1-medium text-text-tertiary">INR · Kalaa Enterprise</p>
      </aside>

      {/* Auth Form Column */}
      <div className="app-gutter pt-safe pb-safe flex min-h-dvh flex-col">
        <div className="mx-auto flex w-full max-w-md justify-end">
          <ThemeToggle collapsed className="rounded-full border border-border-default bg-[var(--fintech-surface)] shadow-xs" />
        </div>

        <div className="stagger-page mx-auto my-auto w-full max-w-md py-6">
          <div className="mb-8 lg:hidden">
            <BrandLockup size="lg" align="center" />
          </div>

          {mode === 'registered' ? (
            <Card className="p-6 text-center">
              <RiCheckboxCircleLine className="mx-auto h-10 w-10 text-status-lime-text" />
              <div className="mt-3 flex justify-center">
                <StatusDot tone="orange" className="text-[12px]">
                  Pending Approval
                </StatusDot>
              </div>
              <h2 className="font-display mt-2 text-[22px] font-light text-text-primary">
                Registration submitted
              </h2>
              <p className="mt-2 text-body-regular text-text-secondary">
                Your account for{' '}
                <strong className="font-semibold text-text-primary">{companyName}</strong> is
                pending approval by Kalaa Enterprise. Once approved, sign in with your mobile
                number and password.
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
            <Card className="p-6 lg:p-7">
              <div className="mb-6 grid grid-cols-2 rounded-xl border border-border-default bg-[var(--fintech-surface-soft)] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('customer-login');
                  }}
                  className={cx(
                    'h-9 rounded-lg text-body-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer',
                    mode === 'customer-login'
                      ? 'bg-[var(--fintech-surface)] text-text-primary shadow-xs'
                      : 'text-text-secondary hover:text-text-primary',
                  )}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('register');
                  }}
                  className={cx(
                    'h-9 rounded-lg text-body-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer',
                    mode === 'register'
                      ? 'bg-[var(--fintech-surface)] text-text-primary shadow-xs'
                      : 'text-text-secondary hover:text-text-primary',
                  )}
                >
                  Register
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl bg-status-rose-background px-3.5 py-2.5 text-footnote-medium text-status-rose-text"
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
                  <div className="pt-0.5 text-center">
                    <button
                      type="button"
                      onClick={() => setForgotOpen((v) => !v)}
                      className="rounded text-caption-1-medium text-text-secondary underline-offset-2 hover:text-text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  {forgotOpen && (
                    <div className="rounded-xl border border-border-default bg-[var(--fintech-surface-soft)] px-3.5 py-2.5 text-[12px] leading-relaxed text-text-secondary">
                      Password resets are issued securely by Kalaa Enterprise. Contact your account
                      administrator with your registered mobile number to set a new password.
                    </div>
                  )}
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
                  <p className="text-caption-1-regular text-text-secondary">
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

          <div className="mt-4">
            <InstallAppBanner />
          </div>
        </div>
      </div>
    </div>
  );
}
