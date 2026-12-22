import { useCallback, useEffect, useState } from 'react';
import { RiNotification3Line, RiNotificationOffLine, RiShareLine } from '@remixicon/react';
import { Button, Card, StatusDot } from './ui';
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
    checked: false,
    supported: isPushSupported(),
    permission: isPushSupported() ? Notification.permission : 'unsupported',
    serverConfigured: false,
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
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshStatus();
      }
    };
    document.addEventListener('visibilitychange', onFocusOrVisible);
    window.addEventListener('focus', onFocusOrVisible);
    return () => {
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      window.removeEventListener('focus', onFocusOrVisible);
    };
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
    if (snapshot.statusError && !enabled) {
      toast(snapshot.statusError, 'error');
      await refreshStatus();
      return;
    }
    if (!snapshot.serverConfigured && !enabled) {
      toast('Push notifications are not configured on the server yet (VAPID keys required)', 'error');
      return;
    }
    if (snapshot.permission === 'denied') {
      toast('Notifications are blocked — allow notifications for this site in your browser settings', 'error');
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
        toast('Test alert sent — check your device notification tray', 'success');
      } else {
        toast(res.reason || 'No active push subscription found on this device', 'error');
      }
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setTesting(false);
    }
  };

  const statusLabel = !snapshot.checked
    ? '...'
    : ios && !standalone
      ? 'Install'
      : !snapshot.supported
        ? 'N/A'
        : snapshot.statusError
          ? 'Retry'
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
  const { busy, testing, enabled, snapshot, statusLabel, toggle, sendTest } = usePushToggle();

  return (
    <div className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-1.5">
      <button
        type="button"
        onClick={() => void toggle()}
        disabled={busy}
        className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left transition-opacity hover:opacity-85 disabled:opacity-60 cursor-pointer"
      >
        <span className="flex items-center gap-3 text-[14px] font-medium text-text-primary">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--fintech-surface-soft)] text-text-primary">
            {enabled ? (
              <RiNotification3Line className="h-3.5 w-3.5" />
            ) : (
              <RiNotificationOffLine className="h-3.5 w-3.5 text-text-secondary" />
            )}
          </span>
          <span>Push alerts</span>
        </span>
        <StatusDot
          tone={
            enabled
              ? 'green'
              : snapshot.permission === 'denied' || snapshot.statusError
                ? 'red'
                : 'orange'
          }
          className="text-[11.5px] text-text-secondary"
        >
          {busy ? '...' : statusLabel}
        </StatusDot>
      </button>
      {enabled && (
        <Button size="sm" variant="secondary" loading={testing} onClick={() => void sendTest()}>
          Test
        </Button>
      )}
    </div>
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--fintech-surface-soft)] text-text-primary">
            {enabled ? (
              <RiNotification3Line className="h-4 w-4" />
            ) : (
              <RiNotificationOffLine className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate text-[15px] font-semibold text-text-primary">Push notifications</p>
              <StatusDot
                tone={
                  enabled
                    ? 'green'
                    : snapshot.permission === 'denied' || snapshot.statusError
                      ? 'red'
                      : 'orange'
                }
                className="text-caption-2-semibold text-text-secondary"
              >
                {statusLabel}
              </StatusDot>
            </div>
            <p className="mt-0.5 text-caption-1-regular text-text-secondary">
              {!snapshot.checked
                ? 'Checking device push status...'
                : snapshot.statusError
                  ? snapshot.statusError
                  : !snapshot.serverConfigured
                    ? 'Push server keys (VAPID) are not configured yet'
                    : enabled
                      ? `Active on this device (${snapshot.activeDevicesCount} subscribed)`
                      : snapshot.permission === 'denied'
                        ? 'Blocked in browser settings — allow notifications for this site to re-enable'
                        : 'Currently off · tap Turn On to receive alerts'}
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
            >
              {enabled ? 'Turn Off' : snapshot.permission === 'denied' ? 'How to Allow' : 'Turn On'}
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
