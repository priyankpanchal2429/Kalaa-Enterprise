import { useState } from 'react';
import { RiNotification3Line, RiNotificationOffLine, RiShareLine } from '@remixicon/react';
import { Button, Card } from './ui';
import {
  isIosDevice,
  isPushSupported,
  isStandalonePwa,
  subscribeDeviceToPush,
  unsubscribeDeviceFromPush,
} from '@/lib/push';
import { useApp } from '@/contexts/AppContext';

export function PushMenuRow({ onDone }: { onDone?: () => void }) {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const supported = isPushSupported();
  const ios = isIosDevice();
  const standalone = isStandalonePwa();
  const permission = supported ? Notification.permission : 'unsupported';
  const enabled = supported && permission === 'granted';

  const handleClick = async () => {
    if (busy) return;
    if (ios && !standalone) {
      toast('Tap Share → Add to Home Screen in Safari to enable push alerts', 'info');
      onDone?.();
      return;
    }
    if (!supported) {
      toast('Push notifications are not supported in this browser', 'info');
      onDone?.();
      return;
    }
    if (permission === 'denied') {
      toast('Notifications are blocked in browser settings', 'error');
      onDone?.();
      return;
    }
    setBusy(true);
    try {
      if (enabled) {
        await unsubscribeDeviceFromPush();
        toast('Push notifications disabled', 'info');
      } else {
        await subscribeDeviceToPush();
        toast('Push notifications enabled', 'success');
      }
      onDone?.();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const statusLabel =
    ios && !standalone
      ? 'Install'
      : !supported
        ? 'N/A'
        : permission === 'denied'
          ? 'Blocked'
          : enabled
            ? 'On'
            : 'Off';

  return (
    <button
      type="button"
      role="menuitem"
      disabled={busy}
      onClick={() => void handleClick()}
      className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-body-medium text-text-primary transition-colors hover:bg-[var(--fintech-surface-soft)] disabled:opacity-60 cursor-pointer"
    >
      <span className="flex items-center gap-2.5">
        {enabled ? (
          <RiNotification3Line className="h-4 w-4 text-text-secondary" />
        ) : (
          <RiNotificationOffLine className="h-4 w-4 text-text-secondary" />
        )}
        <span>Push alerts</span>
      </span>
      <span className="text-caption-1-semibold text-text-secondary">
        {busy ? '...' : statusLabel}
      </span>
    </button>
  );
}

export function PushOptInCard() {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const supported = isPushSupported();
  const ios = isIosDevice();
  const standalone = isStandalonePwa();
  const permission = supported ? Notification.permission : 'unsupported';

  const handleEnable = async () => {
    setBusy(true);
    try {
      await subscribeDeviceToPush();
      toast('Push notifications enabled on this device', 'success');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    setBusy(true);
    try {
      await unsubscribeDeviceFromPush();
      toast('Push notifications disabled', 'info');
    } finally {
      setBusy(false);
    }
  };

  if (ios && !standalone) {
    return (
      <Card className="p-3.5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-background-secondary-default text-foreground-icon-primary">
            <RiShareLine className="h-4.5 w-4.5" />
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
    <Card className="p-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-background-secondary-default text-foreground-icon-primary">
            {permission === 'granted' ? (
              <RiNotification3Line className="h-4.5 w-4.5" />
            ) : (
              <RiNotificationOffLine className="h-4.5 w-4.5" />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-body-semibold text-text-primary">Push notifications</p>
            <p className="truncate text-caption-1-regular text-text-secondary">
              {permission === 'granted'
                ? 'Active on this device'
                : permission === 'denied'
                  ? 'Blocked in browser settings'
                  : 'Order and payment alerts'}
            </p>
          </div>
        </div>
        {supported && permission === 'granted' ? (
          <Button variant="secondary" size="sm" loading={busy} onClick={handleDisable}>
            Disable
          </Button>
        ) : supported ? (
          <Button size="sm" loading={busy} onClick={handleEnable} disabled={permission === 'denied'}>
            Enable
          </Button>
        ) : null}
      </div>
    </Card>
  );
}
