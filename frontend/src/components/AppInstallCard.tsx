import { useState } from 'react';
import {
  RiCheckLine,
  RiDownload2Line,
  RiFileCopyLine,
  RiQrCodeLine,
  RiShareForwardLine,
  RiSmartphoneLine,
} from '@remixicon/react';
import { apiRequest } from '@/lib/api';
import { useCachedQuery } from '@/hooks/use-cached-query';
import { useApp } from '@/contexts/AppContext';
import { isAndroidDevice, isIosDevice } from '@/lib/push';
import { Button, Card } from './ui';

/**
 * Shown on Customer browser screens (Login & Home) when not running inside an installed PWA.
 * Gives 1-tap native Android Chrome installation when available, or clear 2-step manual hint.
 */
export function InstallAppBanner({ compact = false }: { compact?: boolean }) {
  const { canInstallApp, isStandaloneApp, promptInstallApp, toast } = useApp();
  const [showHint, setShowHint] = useState(false);

  if (isStandaloneApp) return null;

  const ios = isIosDevice();
  const android = isAndroidDevice();
  if (!canInstallApp && !ios && !android) return null;

  const handleInstall = async () => {
    if (canInstallApp) {
      const outcome = await promptInstallApp();
      if (outcome === 'accepted') {
        toast('Installing Kalaa Customer App', 'success');
      }
      return;
    }
    setShowHint((v) => !v);
  };

  return (
    <div
      className={
        compact
          ? 'rounded-2xl bg-[var(--fintech-surface)] p-3.5 shadow-[var(--fintech-card-shadow)] lg:border lg:border-border-default'
          : 'rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-4 shadow-[var(--fintech-card-shadow)]'
      }
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="fintech-black-card flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white">
            <RiSmartphoneLine className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13.5px] font-semibold text-text-primary">
              Install Kalaa App
            </p>
            <p className="truncate text-[11.5px] text-text-secondary">
              {ios
                ? 'Save to iPhone Home Screen'
                : canInstallApp
                  ? 'Add customer app to your phone'
                  : 'Quick access from Android Home Screen'}
            </p>
          </div>
        </div>
        <Button size="sm" onClick={() => void handleInstall()}>
          {canInstallApp ? 'Install App' : 'How to Install'}
        </Button>
      </div>

      {showHint && !canInstallApp && (
        <p className="mt-2.5 rounded-xl bg-[var(--fintech-surface-soft)] px-3 py-2 text-[12px] text-text-secondary">
          {ios ? (
            <>
              Tap <strong>Share</strong> at the bottom of Safari, then tap{' '}
              <strong>Add to Home Screen</strong>.
            </>
          ) : (
            <>
              Tap the browser menu (<strong>⋮</strong>) at top-right in Chrome, then tap{' '}
              <strong>Install app</strong> or <strong>Add to Home screen</strong>.
            </>
          )}
        </p>
      )}
    </div>
  );
}

/**
 * Admin-only QR & direct install link card for sharing the separate Customer App URL (/customer/login).
 */
export function CustomerQrShareCard() {
  const { toast } = useApp();
  const [copied, setCopied] = useState(false);

  const customerUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/customer/login`
      : 'https://kalaaenterprise.vercel.app/customer/login';

  const { data } = useCachedQuery<{ dataUrl: string; targetUrl: string }>(
    `admin:customer-qr:${customerUrl}`,
    () =>
      apiRequest<{ dataUrl: string; targetUrl: string }>(
        `/api/v1/settings/customer-qr?url=${encodeURIComponent(customerUrl)}`,
      ),
  );

  const copyLink = () => {
    navigator.clipboard?.writeText(customerUrl).catch(() => undefined);
    setCopied(true);
    toast('Customer app link copied', 'success');
    setTimeout(() => setCopied(false), 1800);
  };

  const shareWhatsApp = () => {
    const text = `Download / open the Kalaa Enterprise Customer App:\n${customerUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <RiQrCodeLine className="h-4.5 w-4.5 text-text-primary" />
            <h3 className="text-[15px] font-semibold text-text-primary">Customer App QR &amp; Link</h3>
          </div>
          <p className="mt-0.5 text-[12px] text-text-secondary">
            Customers scan this QR code or open the link to install the Customer PWA.
          </p>
        </div>
      </div>

      <div className="flex flex-col items-center gap-4 rounded-2xl bg-[var(--fintech-surface-soft)] p-4 sm:flex-row">
        <div className="flex h-36 w-36 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-2 shadow-xs">
          {data?.dataUrl ? (
            <img
              src={data.dataUrl}
              alt="QR code for Kalaa Customer App"
              className="h-full w-full object-contain"
            />
          ) : (
            <RiQrCodeLine className="h-10 w-10 text-text-tertiary" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2.5 text-center sm:text-left">
          <div className="rounded-xl bg-[var(--fintech-surface)] px-3 py-2 text-[12px] text-text-secondary">
            <p className="text-[10.5px] font-semibold uppercase tracking-wide text-text-tertiary">
              Customer Portal URL
            </p>
            <p className="doc-code mt-0.5 truncate font-medium text-text-primary">{customerUrl}</p>
          </div>

          <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
            <Button size="sm" variant="secondary" onClick={copyLink}>
              {copied ? <RiCheckLine className="h-3.5 w-3.5" /> : <RiFileCopyLine className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy Link'}
            </Button>
            <Button size="sm" variant="secondary" onClick={shareWhatsApp}>
              <RiShareForwardLine className="h-3.5 w-3.5" /> WhatsApp
            </Button>
            {data?.dataUrl && (
              <a
                href={data.dataUrl}
                download="kalaa-customer-app-qr.png"
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--fintech-surface)] px-3.5 text-[12px] font-semibold text-text-primary shadow-2xs transition-opacity hover:opacity-85 lg:rounded-[8px]"
              >
                <RiDownload2Line className="h-3.5 w-3.5" /> Save QR
              </a>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
