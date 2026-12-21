import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RiShieldCheckLine } from '@remixicon/react';
import { Input } from '@/components/ui';
import { BrandLockup } from '@/components/BrandLogo';
import { ThemeToggle } from '@/components/application/theme/theme-toggle';
import { Spinner } from '@/components/base/spinner/spinner';
import { apiRequest, ApiError } from '@/lib/api';
import { useApp, type AuthUser } from '@/contexts/AppContext';
import { useAppManifest } from '@/lib/useAppManifest';

export function AdminLoginPage() {
  useAppManifest('admin');
  const { setSession } = useApp();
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
    <div className="app-gutter flex min-h-dvh flex-col justify-between bg-[var(--fintech-canvas)] py-6 pt-safe pb-safe">
      {/* Top Bar: Admin badge next to Dark Mode icon */}
      <div className="mx-auto flex w-full max-w-sm items-center justify-end gap-2">
        <span className="rounded-full border border-border-default bg-[var(--fintech-surface)] px-3 py-1 text-caption-1-semibold text-text-secondary shadow-xs">
          Admin
        </span>
        <ThemeToggle
          collapsed
          className="rounded-full border border-border-default bg-[var(--fintech-surface)] shadow-xs"
        />
      </div>

      <div className="animate-page mx-auto my-auto w-full max-w-sm py-6">
        <div className="mb-7">
          <BrandLockup size="lg" align="center" />
        </div>

        <div className="rounded-[24px] bg-[var(--fintech-surface)] p-6 shadow-[var(--fintech-card-shadow)]">
          <div className="mb-5 flex items-center gap-2 text-footnote-medium text-text-secondary">
            <RiShieldCheckLine className="h-4 w-4 text-text-primary" />
            <span>Authorized access only</span>
          </div>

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
              className="fintech-black-card mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-[14px] text-body-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              {loading && <Spinner size="xs" aria-hidden />}
              <span>Sign in</span>
            </button>
          </form>
        </div>
      </div>

      <p className="text-center text-caption-1-medium text-text-tertiary">
        Kalaa Enterprise · Admin Portal
      </p>
    </div>
  );
}
