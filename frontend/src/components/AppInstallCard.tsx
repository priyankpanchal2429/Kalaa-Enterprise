import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  RiCheckLine,
  RiDownload2Line,
  RiFileCopyLine,
  RiQrCodeLine,
  RiShareForwardLine,
  RiSmartphoneLine,
} from '@remixicon/react';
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
          ? 'rounded-2xl bg-[var(--fintech-surface)] px-3.5 py-2.5 shadow-[var(--fintech-card-shadow)] lg:border lg:border-border-default'
          : 'rounded-2xl border border-border-default bg-[var(--fintech-surface)] p-4 shadow-[var(--fintech-card-shadow)]'
      }
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="fintech-black-card flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white">
            <RiSmartphoneLine className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-text-primary">
              Install Kalaa App
            </p>
            <p className="truncate text-[11px] text-text-secondary">
              {ios
                ? 'Save to iPhone Home Screen'
                : canInstallApp
                  ? 'Add customer app to your phone'
                  : 'Add to Android Home Screen'}
            </p>
          </div>
        </div>
        <Button size="sm" onClick={() => void handleInstall()}>
          {canInstallApp ? 'Install' : 'How'}
        </Button>
      </div>

      {showHint && !canInstallApp && (
        <p className="mt-2 rounded-xl bg-[var(--fintech-surface-soft)] px-3 py-2 text-[11.5px] leading-relaxed text-text-secondary">
          {ios ? (
            <>
              Tap <strong>Share</strong> at the bottom of Safari, then tap{' '}
              <strong>Add to Home Screen</strong>.
            </>
          ) : (
            <>
              Tap the Chrome menu (<strong>⋮</strong>) at top-right, then tap{' '}
              <strong>Install app</strong> or <strong>Add to Home screen</strong>.
            </>
          )}
        </p>
      )}
    </div>
  );
}

/**
 * Admin QR & direct install link card for sharing the separate Customer App URL (/customer/login).
 * Generates the QR matrix locally in the browser so it renders immediately without network latency.
 */
export function CustomerQrShareCard() {
  const { toast } = useApp();
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  const customerUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/customer/login`
      : 'https://kalaaenterprise.vercel.app/customer/login';

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(customerUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#0f1115', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [customerUrl]);

  const copyLink = () => {
    navigator.clipboard?.writeText(customerUrl).catch(() => undefined);
    setCopied(true);
    toast('Customer app link copied', 'success');
    setTimeout(() => setCopied(false), 1800);
  };

  const shareWhatsApp = () => {
    const text = `Open & install the Kalaa Enterprise Customer App:\n${customerUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const downloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = 'kalaa-customer-app-qr.png';
    link.click();
  };

  return (
    <Card className="space-y-3.5">
      <div className="flex items-start gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--fintech-surface-soft)] text-text-primary">
          <RiQrCodeLine className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-text-primary">Customer App QR &amp; Link</h3>
          <p className="mt-0.5 text-[12px] text-text-secondary">
            Share this QR code so customers open and install the Customer app directly.
          </p>
        </div>
      </div>

      <div className="flex flex-col items-center gap-3 rounded-2xl bg-[var(--fintech-surface-soft)] p-4">
        <div className="flex h-40 w-40 items-center justify-center overflow-hidden rounded-2xl bg-white p-2.5 shadow-xs">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="QR code for Kalaa Customer App"
              className="h-full w-full object-contain"
            />
          ) : (
            <RiQrCodeLine className="h-10 w-10 text-text-tertiary" />
          )}
        </div>

        <div className="w-full rounded-xl bg-[var(--fintech-surface)] px-3 py-2 text-center">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-text-tertiary">
            Customer App URL
          </p>
          <p className="doc-code mt-0.5 truncate text-[12px] font-medium text-text-primary">
            {customerUrl}
          </p>
        </div>

        <div className="grid w-full grid-cols-3 gap-2">
          <Button size="sm" variant="secondary" className="w-full" onClick={copyLink}>
            {copied ? <RiCheckLine className="h-3.5 w-3.5" /> : <RiFileCopyLine className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </Button>
          <Button size="sm" variant="secondary" className="w-full" onClick={shareWhatsApp}>
            <RiShareForwardLine className="h-3.5 w-3.5" />
            <span>Share</span>
          </Button>
          <Button
            size="sm"
            variant="secondary"
            className="w-full"
            disabled={!qrDataUrl}
            onClick={downloadQr}
          >
            <RiDownload2Line className="h-3.5 w-3.5" />
            <span>Save</span>
          </Button>
        </div>
      </div>
    </Card>
  );
}
