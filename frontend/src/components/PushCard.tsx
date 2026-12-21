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
      <Card className="border border-[var(--separator)]">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)]">
            <Share className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[15px] font-semibold">Install on iPhone/iPad for Push Alerts</p>
            <p className="mt-1 text-[13px] text-[var(--label-2)] leading-relaxed">
              Tap the <strong>Share</strong> button in Safari, then choose{' '}
              <strong>Add to Home Screen</strong>. Open Kalaa Enterprise from your Home Screen to
              enable mobile push notifications.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)]">
            {permission === 'granted' ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
          </div>
          <div>
            <p className="text-[15px] font-semibold">Push Notifications</p>
            <p className="text-[13px] text-[var(--label-2)]">
              {permission === 'granted'
                ? 'Active on this device'
                : permission === 'denied'
                  ? 'Blocked in browser settings'
                  : 'Get instant order & payment alerts'}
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
