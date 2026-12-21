import { useState } from 'react';
import { Bell, BellOff, Share } from 'lucide-react';
import { Button, Card } from './ui';
import {
  isIosDevice,
  isPushSupported,
  isStandalonePwa,
  subscribeDeviceToPush,
  unsubscribeDeviceFromPush,
} from '../lib/push';
import { useApp } from '../contexts/AppContext';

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
      <Card className="px-4 py-3">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-grouped)] text-[var(--label)]">
            <Share className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <div>
            <p className="text-[14px] font-semibold leading-tight">Install for push alerts</p>
            <p className="mt-1 text-[12px] leading-relaxed text-[var(--label-2)]">
              Tap <strong>Share</strong> → <strong>Add to Home Screen</strong> in Safari, then open
              from your Home Screen to enable notifications.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-grouped)] text-[var(--label)]">
            {permission === 'granted' ? (
              <Bell className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <BellOff className="h-4 w-4" strokeWidth={1.75} />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold leading-tight">Push notifications</p>
            <p className="truncate text-[12px] text-[var(--label-2)]">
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
