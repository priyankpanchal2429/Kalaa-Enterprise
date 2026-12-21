import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Sun, Moon, CheckCircle2 } from 'lucide-react';
import { Button, Card, Input } from '../../components/ui';
import { apiRequest, ApiError } from '../../lib/api';
import { useApp, type AuthUser } from '../../contexts/AppContext';

export function WelcomeAuthPage({ defaultMode = 'customer-login' }: { defaultMode?: 'customer-login' | 'register' | 'admin-login' }) {
  const [mode, setMode] = useState<'customer-login' | 'register' | 'admin-login' | 'registered'>(defaultMode);
  const { setSession, toast, theme, toggleTheme } = useApp();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [needsTotp, setNeedsTotp] = useState(false);

  // Form states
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
        setError('Enter the 6-digit code from your authenticator app.');
      } else {
        setError((err as Error).message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-grouped)] px-4 py-8 pt-safe pb-safe">
      <div className="mx-auto flex w-full max-w-md justify-end">
        <button
          onClick={toggleTheme}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-cell)] text-[var(--label-2)] shadow-[var(--shadow-card)] cursor-pointer"
          aria-label="Toggle theme"
        >
          {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </button>
      </div>

      <div className="mx-auto my-auto w-full max-w-md py-6">
        {/* Brand Header */}
        <div className="mb-7 text-center">
          <div className="mx-auto mb-3.5 flex h-16 w-16 items-center justify-center rounded-[18px] bg-[var(--accent-fill)] text-[28px] font-bold text-white shadow-sm">
            K
          </div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--label)]">
            KALAA ENTERPRISE
          </h1>
          <p className="mt-1 text-[15px] text-[var(--label-2)]">
            Wholesale Supply & Distribution
          </p>
        </div>

        {mode === 'registered' ? (
          <Card className="p-6 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-[var(--status-green)]" />
            <h2 className="mt-3 text-[20px] font-semibold">Registration Submitted</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[var(--label-2)]">
              Your account for <strong>{companyName}</strong> is pending approval by Kalaa
              Enterprise. Once approved, you can sign in with your mobile number and password.
            </p>
            <Button
              className="mt-6 w-full"
              onClick={() => {
                setPassword('');
                setConfirmPassword('');
                setMode('customer-login');
              }}
            >
              Back to Sign In
            </Button>
          </Card>
        ) : (
          <Card className="p-5 sm:p-6">
            {/* Segmented Control */}
            <div className="mb-5 grid grid-cols-2 rounded-[12px] bg-[var(--fill-2)] p-1">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('customer-login');
                }}
                className={`min-h-[38px] rounded-[9px] text-[14px] font-semibold transition-all cursor-pointer ${
                  mode === 'customer-login'
                    ? 'bg-[var(--bg-cell)] text-[var(--label)] shadow-sm'
                    : 'text-[var(--label-2)]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('register');
                }}
                className={`min-h-[38px] rounded-[9px] text-[14px] font-semibold transition-all cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[var(--bg-cell)] text-[var(--label)] shadow-sm'
                    : 'text-[var(--label-2)]'
                }`}
              >
                Register
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-[12px] bg-[var(--status-red-bg)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--status-red)]">
                {error}
              </div>
            )}

            {mode === 'customer-login' && (
              <form onSubmit={handleCustomerLogin} className="space-y-4">
                <Input
                  label="Mobile Number"
                  type="tel"
                  inputMode="numeric"
                  placeholder="10-digit mobile number"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  required
                />
                <Input
                  label="Password"
                  type="password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <Button type="submit" loading={loading} className="w-full" size="lg">
                  Sign In
                </Button>
              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <Input
                  label="Customer Name"
                  placeholder="Full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
                <Input
                  label="Company / Shop Name"
                  placeholder="Business name"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  required
                />
                <Input
                  label="Mobile Number"
                  type="tel"
                  inputMode="numeric"
                  placeholder="10-digit Indian mobile"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  required
                />
                <Input
                  label="Password"
                  type="password"
                  placeholder="Min 8 chars, letter & number"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <Input
                  label="Confirm Password"
                  type="password"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
                <p className="text-[12px] text-[var(--label-2)]">
                  Admin approval is required before your account becomes active. Profile details can
                  only be modified by Kalaa Enterprise after registration.
                </p>
                <Button type="submit" loading={loading} className="w-full" size="lg">
                  Submit Registration
                </Button>
              </form>
            )}

            {mode === 'admin-login' && (
              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--accent-text)]">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Admin Portal Sign In</span>
                </div>
                <Input
                  label="Admin Username"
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
                  placeholder="Enter admin password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                {needsTotp && (
                  <Input
                    label="2FA Authenticator Code"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="6-digit code"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    required
                  />
                )}
                <Button type="submit" loading={loading} className="w-full" size="lg">
                  Sign In as Admin
                </Button>
              </form>
            )}
          </Card>
        )}

        {mode !== 'registered' && (
          <div className="mt-5 text-center">
            {mode === 'admin-login' ? (
              <button
                onClick={() => {
                  setError('');
                  setMode('customer-login');
                }}
                className="text-[14px] font-medium text-[var(--accent-text)] cursor-pointer"
              >
                ← Back to Customer Sign In
              </button>
            ) : (
              <button
                onClick={() => {
                  setError('');
                  setMode('admin-login');
                }}
                className="text-[13px] font-medium text-[var(--label-2)] hover:text-[var(--accent-text)] cursor-pointer"
              >
                Admin Login
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
