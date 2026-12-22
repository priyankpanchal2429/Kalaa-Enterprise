import { useCallback, useEffect, useState } from 'react';
import { RiNotification3Line, RiNotificationOffLine, RiShareLine } from '@remixicon/react';
import { Button, Card } from './ui';
import {
  getDevicePushStatus,
  isIosDevice,
  isPushSupported,
  isStandalonePwa,
  sendTestPushAlert,
  subscribeDeviceToPush,
  unsubscribeDeviceFromPush,
  type PushStatusSnapshot,
} from '@/lib/push';
import { useApp } from '@/contexts/AppContext';

/** Shared push notification status, subscription, and test-alert logic. */
export function usePushToggle() {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [snapshot, setSnapshot] = useState<PushStatusSnapshot>(() => ({
    supported: isPushSupported(),
    permission: isPushSupported() ? Notification.permission : 'unsupported',
    serverConfigured: true,
    activeOnDevice: false,
    activeDevicesCount: 0,
  }));

  const ios = isIosDevice();
  const standalone = isStandalonePwa();

  const refreshStatus = useCallback(async () => {
    const next = await getDevicePushStatus();
    setSnapshot(next);
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const enabled = snapshot.supported && snapshot.activeOnDevice;

  const toggle = async () => {
    if (busy) return;
    if (ios && !standalone) {
      toast('Tap Share → Add to Home Screen in Safari to enable push alerts', 'info');
      return;
    }
    if (!snapshot.supported) {
      toast('Push notifications are not supported in this browser', 'info');
      return;
    }
    if (!snapshot.serverConfigured && !enabled) {
      toast('Push server keys (VAPID) are not configured on Render yet', 'error');
      return;
    }
    if (snapshot.permission === 'denied') {
      toast('Notifications are blocked in browser settings', 'error');
      return;
    }
    setBusy(true);
    try {
      if (enabled) {
        await unsubscribeDeviceFromPush();
        toast('Push alerts turned off for this device', 'info');
      } else {
        await subscribeDeviceToPush();
        toast('Push alerts turned on for this device', 'success');
      }
      await refreshStatus();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const sendTest = async () => {
    if (testing) return;
    setTesting(true);
    try {
      const res = await sendTestPushAlert();
      if (res.sent > 0) {
        toast('Test alert sent — check your notifications', 'success');
      } else {
        toast(res.reason || 'No active push subscription found on this device', 'error');
      }
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setTesting(false);
    }
  };

  const statusLabel =
    ios && !standalone
      ? 'Install'
      : !snapshot.supported
        ? 'N/A'
        : !snapshot.serverConfigured
          ? 'Setup'
          : snapshot.permission === 'denied'
            ? 'Blocked'
            : enabled
              ? 'On'
              : 'Off';

  return {
    busy,
    testing,
    enabled,
    snapshot,
    ios,
    standalone,
    statusLabel,
    toggle,
    sendTest,
  };
}

export function PushPreferenceRow() {
  const { busy, enabled, statusLabel, toggle } = usePushToggle();

  return (
    <button
      type="button"
      onClick={() => void toggle()}
      disabled={busy}
      className="flex h-11 w-full items-center justify-between px-4 text-left transition-colors hover:bg-[var(--fintech-surface-soft)]/70 disabled:opacity-60 cursor-pointer"
    >
      <span className="flex items-center gap-3 text-[14px] font-medium text-text-primary">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--fintech-surface-soft)] text-text-primary">
          {enabled ? (
            <RiNotification3Line className="h-3.5 w-3.5" />
          ) : (
            <RiNotificationOffLine className="h-3.5 w-3.5 text-text-secondary" />
          )}
        </span>
        <span>Push alerts</span>
      </span>
      <span
        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
          enabled
            ? 'fintech-black-card text-white'
            : 'bg-[var(--fintech-surface-soft)] text-text-secondary'
        }`}
      >
        {busy ? '...' : statusLabel}
      </span>
    </button>
  );
}

export function PushOptInCard() {
  const { busy, testing, enabled, snapshot, ios, standalone, statusLabel, toggle, sendTest } =
    usePushToggle();

  if (ios && !standalone) {
    return (
      <Card className="p-4 lg:p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--fintech-surface-soft)] text-text-primary">
            <RiShareLine className="h-4 w-4" />
          </div>
          <div>
            <p className="text-body-semibold text-text-primary">Install for push alerts</p>
            <p className="mt-1 text-caption-1-regular text-text-secondary">
              Tap <strong>Share</strong> → <strong>Add to Home Screen</strong> in Safari, then open
              from your Home Screen to enable notifications.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="space-y-3 p-4 lg:p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--fintech-surface-soft)] text-text-primary">
            {enabled ? (
              <RiNotification3Line className="h-4 w-4" />
            ) : (
              <RiNotificationOffLine className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate text-body-semibold text-text-primary">Push notifications</p>
              <span
                className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                  enabled
                    ? 'fintech-black-card text-white'
                    : 'bg-[var(--fintech-surface-soft)] text-text-secondary'
                }`}
              >
                {statusLabel}
              </span>
            </div>
            <p className="truncate text-caption-1-regular text-text-secondary">
              {!snapshot.serverConfigured
                ? 'Set VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY on Render'
                : enabled
                  ? `Active on this device (${snapshot.activeDevicesCount} subscribed)`
                  : snapshot.permission === 'denied'
                    ? 'Blocked in browser settings'
                    : 'Currently off · tap Enable to receive alerts'}
            </p>
          </div>
        </div>
        {snapshot.supported && (
          <div className="flex shrink-0 items-center gap-2">
            {enabled && (
              <Button
                variant="secondary"
                size="sm"
                loading={testing}
                onClick={() => void sendTest()}
              >
                Test
              </Button>
            )}
            <Button
              variant={enabled ? 'secondary' : 'primary'}
              size="sm"
              loading={busy}
              onClick={() => void toggle()}
              disabled={(!enabled && snapshot.permission === 'denied') || !snapshot.serverConfigured}
            >
              {enabled ? 'Turn Off' : 'Turn On'}
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
