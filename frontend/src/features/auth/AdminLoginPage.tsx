import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Sun, Moon } from 'lucide-react';
import { Button, Card, Input } from '../../components/ui';
import { BrandLogo } from '../../components/BrandLogo';
import { apiRequest, ApiError } from '../../lib/api';
import { useApp, type AuthUser } from '../../contexts/AppContext';
import { useAppManifest } from '../../lib/useAppManifest';

export function AdminLoginPage() {
  useAppManifest('admin');
  const { setSession, theme, toggleTheme } = useApp();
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
    <div className="flex min-h-dvh flex-col bg-[var(--bg-grouped)] px-4 py-6 pt-safe pb-safe">
      <div className="mx-auto flex w-full max-w-sm justify-end">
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

      <div className="mx-auto my-auto w-full max-w-sm py-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <BrandLogo className="mb-3 h-14 w-14 rounded-[var(--radius-md)]" />
          <h1 className="text-[20px] font-semibold text-[var(--label)]">Admin console</h1>
          <p className="mt-1 text-[13px] text-[var(--label-2)]">Kalaa Enterprise</p>
        </div>

        <Card className="p-6">
          <div className="mb-5 flex items-center gap-2 text-[13px] font-medium text-[var(--label-2)]">
            <ShieldCheck className="h-4 w-4 text-[var(--accent-text)]" strokeWidth={1.6} />
            <span>Authorized access only</span>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-[var(--radius-sm)] bg-[var(--status-red-bg)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--status-red)]"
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
            <Button type="submit" loading={loading} className="w-full" size="lg">
              Sign in
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
