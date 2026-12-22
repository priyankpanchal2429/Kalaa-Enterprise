import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RiPulseLine, RiShieldCheckLine } from '@remixicon/react';
import { Input } from '@/components/ui';
import { BrandLockup } from '@/components/BrandLogo';
import { ThemeToggle } from '@/components/application/theme/theme-toggle';
import { Spinner } from '@/components/base/spinner/spinner';
import { apiRequest, ApiError } from '@/lib/api';
import { useApp, type AuthUser } from '@/contexts/AppContext';
import { useAppManifest } from '@/lib/useAppManifest';

export function AdminLoginPage() {
  useAppManifest('admin');
  const { user, setSession } = useApp();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [needsTotp, setNeedsTotp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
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
    <div className="min-h-dvh bg-[var(--fintech-canvas)] lg:grid lg:grid-cols-2">
      {/* Desktop Brand & Security Column */}
      <aside className="hidden border-r border-border-default bg-[var(--fintech-surface)] p-12 lg:flex lg:flex-col lg:justify-between">
        <BrandLockup size="md" badge="Admin" />

        <div className="max-w-md space-y-6">
          <div className="space-y-3">
            <span className="inline-flex rounded-full bg-[var(--fintech-surface-soft)] px-3 py-1 text-[11.5px] font-semibold text-text-secondary">
              Admin Console
            </span>
            <h1 className="text-[28px] font-semibold leading-[1.2] tracking-[-0.025em] text-text-primary">
              Operations, dispatch, and receivable control in one console
            </h1>
            <p className="text-[14px] leading-relaxed text-text-secondary">
              Verify wholesale client registrations, confirm incoming orders, record partial
              deliveries, issue GST invoices, and reconcile ledger receipts.
            </p>
          </div>

          <div className="space-y-3.5 border-t border-separator-border pt-6 text-[13px] text-text-secondary">
            <div className="flex items-center gap-3">
              <RiShieldCheckLine className="h-4 w-4 shrink-0 text-text-primary" />
              <span>Role-isolated admin session with optional TOTP two-factor auth</span>
            </div>
            <div className="flex items-center gap-3">
              <RiPulseLine className="h-4 w-4 shrink-0 text-text-primary" />
              <span>Real-time order, delivery, and payment stream sync</span>
            </div>
          </div>
        </div>

        <p className="doc-code text-[11.5px] font-medium text-text-tertiary">
          ADMIN PORTAL · KALAA ENTERPRISE
        </p>
      </aside>

      {/* Sign-In Column (mobile + desktop right) */}
      <div className="app-gutter pt-safe pb-safe flex min-h-dvh flex-col justify-between">
        <div className="mx-auto flex w-full max-w-sm items-center justify-end gap-2 lg:max-w-md">
          <span className="rounded-full border border-border-default bg-[var(--fintech-surface)] px-3 py-1 text-caption-1-semibold text-text-secondary shadow-xs lg:hidden">
            Admin
          </span>
          <ThemeToggle
            collapsed
            className="rounded-full border border-border-default bg-[var(--fintech-surface)] shadow-xs"
          />
        </div>

        <div className="animate-page mx-auto my-auto w-full max-w-sm py-6">
          <div className="mb-7 lg:hidden">
            <BrandLockup size="lg" align="center" />
          </div>

          <div className="rounded-[24px] bg-[var(--fintech-surface)] p-6 shadow-[var(--fintech-card-shadow)] lg:rounded-2xl lg:border lg:border-border-default lg:p-7">
            <div className="mb-5 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-text-primary">
                  Admin sign in
                </h2>
                <p className="mt-0.5 text-[12.5px] text-text-secondary">
                  Authorized operators only
                </p>
              </div>
              <span className="rounded-full bg-[var(--fintech-surface-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-text-secondary">
                Admin
              </span>
            </div>

            {user?.role === 'CUSTOMER' && (
              <div className="mb-4 rounded-xl border border-border-default bg-[var(--fintech-surface-soft)] px-3.5 py-2.5 text-[12px] text-text-secondary">
                Signed in as customer on this browser. Signing in here switches to Admin.
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-xl bg-status-rose-background px-3.5 py-2.5 text-footnote-medium text-status-rose-text"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Username"
                type="text"
                autoComplete="username"
                placeholder="Enter admin username"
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
              <button
                type="submit"
                disabled={loading}
                className="fintech-black-card mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-[14px] text-body-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-50 lg:h-10 lg:rounded-[10px] cursor-pointer"
              >
                {loading && <Spinner size="xs" aria-hidden />}
                <span>Sign in</span>
              </button>
            </form>
          </div>
        </div>

        <p className="text-center text-caption-1-medium text-text-tertiary lg:invisible">
          Kalaa Enterprise · Admin Portal
        </p>
      </div>
    </div>
  );
}
