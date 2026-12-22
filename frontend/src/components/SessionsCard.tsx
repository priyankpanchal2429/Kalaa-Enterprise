import { useState } from 'react';
import { RiComputerLine, RiLogoutBoxRLine } from '@remixicon/react';
import { apiRequest } from '@/lib/api';
import { useCachedQuery } from '@/hooks/use-cached-query';
import { useApp } from '@/contexts/AppContext';
import { Button, Card } from './ui';

export interface SessionRow {
  sessionId: string;
  deviceLabel: string;
  lastActiveAt: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export function SessionsCard({
  embedded = false,
  onSessionsChange,
}: {
  embedded?: boolean;
  onSessionsChange?: () => void;
}) {
  const { logoutAll, liveTick, toast } = useApp();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [signingOutAll, setSigningOutAll] = useState(false);

  const {
    data: sessions = [],
    loading,
    refetch: load,
  } = useCachedQuery<SessionRow[]>(
    'auth:sessions',
    () => apiRequest<SessionRow[]>('/api/v1/auth/sessions'),
    {
      refreshToken: liveTick,
      onError: (err) => toast(err.message, 'error'),
    },
  );

  const revoke = async (sessionId: string) => {
    setBusyId(sessionId);
    try {
      await apiRequest(`/api/v1/auth/sessions/${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
      });
      toast('Session revoked', 'info');
      await load();
      onSessionsChange?.();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleLogoutAll = async () => {
    if (signingOutAll) return;
    setSigningOutAll(true);
    try {
      await logoutAll();
    } finally {
      setSigningOutAll(false);
    }
  };

  const inner = (
    <div className="space-y-2.5">
      {!embedded && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-text-primary">
            <RiComputerLine className="h-4 w-4 text-text-secondary" />
            <span>Active sessions</span>
          </div>
          <span className="rounded-full bg-[var(--fintech-surface-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-text-secondary tabular-nums">
            {sessions.length} device{sessions.length === 1 ? '' : 's'}
          </span>
        </div>
      )}

      {loading && sessions.length === 0 ? (
        <p className="text-[12.5px] text-text-secondary">Loading sessions...</p>
      ) : sessions.length === 0 ? (
        <p className="text-[12.5px] text-text-secondary">No active sessions found.</p>
      ) : (
        <div className="divide-y divide-separator-border rounded-2xl bg-[var(--fintech-surface-soft)] px-3.5">
          {sessions.map((s) => (
            <div key={s.sessionId} className="flex items-center justify-between gap-2.5 py-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-[13px] font-semibold text-text-primary">
                    {s.deviceLabel}
                  </p>
                  {s.isCurrent && (
                    <span className="shrink-0 rounded-full bg-[var(--fintech-surface)] px-2 py-0.5 text-[10px] font-semibold text-text-primary shadow-2xs">
                      This device
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-text-secondary tabular-nums">
                  Active {new Date(s.lastActiveAt).toLocaleString('en-IN')}
                </p>
              </div>
              {!s.isCurrent && (
                <button
                  type="button"
                  disabled={busyId === s.sessionId}
                  onClick={() => void revoke(s.sessionId)}
                  className="shrink-0 rounded-full bg-[var(--fintech-surface)] px-2.5 py-1 text-[11px] font-semibold text-[#dc2626] shadow-2xs transition-opacity hover:opacity-80 disabled:opacity-50 dark:text-[#f87171] cursor-pointer"
                >
                  {busyId === s.sessionId ? '...' : 'Revoke'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <Button
        variant="secondary"
        size="sm"
        className="w-full"
        loading={signingOutAll}
        onClick={() => void handleLogoutAll()}
      >
        <RiLogoutBoxRLine className="h-3.5 w-3.5" />
        <span>Sign out of all devices</span>
      </Button>
    </div>
  );

  if (embedded) return inner;
  return <Card className="p-4 lg:p-5">{inner}</Card>;
}
