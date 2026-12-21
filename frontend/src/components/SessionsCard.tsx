import { useCallback, useEffect, useState } from 'react';
import { MonitorSmartphone, LogOut } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useApp } from '../contexts/AppContext';
import { Badge, Button } from './ui';

interface SessionRow {
  sessionId: string;
  deviceLabel: string;
  lastActiveAt: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export function SessionsCard() {
  const { logoutAll, toast } = useApp();
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await apiRequest<SessionRow[]>('/api/v1/auth/sessions');
      setSessions(list);
    } catch {
      // Ignore silently on unauthenticated transition
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const revoke = async (sessionId: string) => {
    setBusyId(sessionId);
    try {
      await apiRequest(`/api/v1/auth/sessions/${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
      });
      toast('Session revoked', 'info');
      await load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="rounded-[var(--radius-lg)] bg-[var(--bg-cell)] p-4 shadow-[var(--shadow-card)] space-y-3">
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--label)]">
          <MonitorSmartphone className="h-4 w-4 text-[var(--label-2)]" strokeWidth={1.7} />
          <span>Active sessions</span>
        </div>
        <span className="text-[12px] text-[var(--label-2)] tabular-nums">
          {sessions.length} device{sessions.length === 1 ? '' : 's'}
        </span>
      </div>

      {loading ? (
        <p className="px-1 text-[13px] text-[var(--label-2)]">Loading sessions...</p>
      ) : sessions.length === 0 ? (
        <p className="px-1 text-[13px] text-[var(--label-2)]">No active sessions found.</p>
      ) : (
        <div className="divide-y divide-[var(--separator)] rounded-[var(--radius-md)] bg-[var(--bg-grouped)] px-3.5">
          {sessions.map((s) => (
            <div key={s.sessionId} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-[14px] font-medium text-[var(--label)]">
                    {s.deviceLabel}
                  </p>
                  {s.isCurrent && <Badge tone="green">This device</Badge>}
                </div>
                <p className="text-[12px] text-[var(--label-2)] tabular-nums">
                  Last active {new Date(s.lastActiveAt).toLocaleString('en-IN')}
                </p>
              </div>
              {!s.isCurrent && (
                <Button
                  size="sm"
                  variant="danger"
                  loading={busyId === s.sessionId}
                  onClick={() => revoke(s.sessionId)}
                >
                  Revoke
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      <Button variant="secondary" size="sm" className="w-full" onClick={logoutAll}>
        <LogOut className="h-4 w-4" />
        Sign out of all devices
      </Button>
    </section>
  );
}
