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

/** Shared push notification permission & toggle logic used across cards and settings rows. */
export function usePushToggle() {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const supported = isPushSupported();
  const ios = isIosDevice();
  const standalone = isStandalonePwa();
  const permission = supported ? Notification.permission : 'unsupported';
  const enabled = supported && permission === 'granted';

  const toggle = async () => {
    if (busy) return;
    if (ios && !standalone) {
      toast('Tap Share → Add to Home Screen in Safari to enable push alerts', 'info');
      return;
    }
    if (!supported) {
      toast('Push notifications are not supported in this browser', 'info');
      return;
    }
    if (permission === 'denied') {
      toast('Notifications are blocked in browser settings', 'error');
      return;
    }
    setBusy(true);
    try {
      if (enabled) {
        await unsubscribeDeviceFromPush();
        toast('Push notifications disabled', 'info');
      } else {
        await subscribeDeviceToPush();
        toast('Push notifications enabled on this device', 'success');
      }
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

  return { busy, enabled, supported, ios, standalone, permission, statusLabel, toggle };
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
  const { busy, enabled, supported, ios, standalone, permission, toggle } = usePushToggle();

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
    <Card className="p-4 lg:p-5">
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
            <p className="truncate text-body-semibold text-text-primary">Push notifications</p>
            <p className="truncate text-caption-1-regular text-text-secondary">
              {enabled
                ? 'Active on this device'
                : permission === 'denied'
                  ? 'Blocked in browser settings'
                  : 'Order and payment alerts'}
            </p>
          </div>
        </div>
        {supported && (
          <Button
            variant={enabled ? 'secondary' : 'primary'}
            size="sm"
            loading={busy}
            onClick={() => void toggle()}
            disabled={!enabled && permission === 'denied'}
          >
            {enabled ? 'Disable' : 'Enable'}
          </Button>
        )}
      </div>
    </Card>
  );
}
