import { useCallback, useEffect, useState } from 'react';
import { RiComputerLine, RiLogoutBoxRLine } from '@remixicon/react';
import { apiRequest } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';
import { Badge, Button, Card } from './ui';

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
    <Card className="space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-body-semibold text-text-primary">
          <RiComputerLine className="h-4 w-4 text-foreground-icon-secondary" />
          <span>Active sessions</span>
        </div>
        <span className="text-caption-1-medium text-text-secondary tabular-nums">
          {sessions.length} device{sessions.length === 1 ? '' : 's'}
        </span>
      </div>

      {loading ? (
        <p className="text-footnote-regular text-text-secondary">Loading sessions...</p>
      ) : sessions.length === 0 ? (
        <p className="text-footnote-regular text-text-secondary">No active sessions found.</p>
      ) : (
        <div className="divide-y divide-separator-border rounded-xl border border-border-default bg-background-secondary-default px-3.5">
          {sessions.map((s) => (
            <div key={s.sessionId} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-body-medium text-text-primary">{s.deviceLabel}</p>
                  {s.isCurrent && <Badge tone="green">This device</Badge>}
                </div>
                <p className="text-caption-1-regular text-text-secondary tabular-nums">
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
        <RiLogoutBoxRLine className="h-4 w-4" />
        Sign out of all devices
      </Button>
    </Card>
  );
}
