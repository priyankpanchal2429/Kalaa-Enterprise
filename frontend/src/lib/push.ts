import { apiRequest } from './api';

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function isAndroidDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android/i.test(navigator.userAgent);
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** Resolves the active Service Worker registration with a hard timeout so UI toggles never hang. */
async function getReadyServiceWorker(timeoutMs = 5000): Promise<ServiceWorkerRegistration> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    throw new Error('Service Worker is not available in this browser.');
  }
  const existing = await navigator.serviceWorker.getRegistration();
  if (!existing) {
    await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => undefined);
  }
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Service Worker did not activate in time. Reload and retry.')), timeoutMs),
    ),
  ]);
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; ++i) {
    out[i] = raw.charCodeAt(i);
  }
  return out;
}

export interface PushStatusSnapshot {
  checked: boolean;
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  serverConfigured: boolean;
  activeOnDevice: boolean;
  activeDevicesCount: number;
  statusError?: string;
}

export async function getDevicePushStatus(): Promise<PushStatusSnapshot> {
  const supported = isPushSupported();
  if (!supported) {
    return {
      checked: true,
      supported: false,
      permission: 'unsupported',
      serverConfigured: false,
      activeOnDevice: false,
      activeDevicesCount: 0,
    };
  }

  const permission = Notification.permission;
  let endpoint = '';
  try {
    const reg = await getReadyServiceWorker(4000);
    const sub = await reg.pushManager.getSubscription();
    endpoint = sub?.endpoint ?? '';
  } catch {
    endpoint = '';
  }

  try {
    const status = await apiRequest<{
      serverConfigured: boolean;
      activeOnDevice: boolean;
      activeDevicesCount: number;
    }>(
      `/api/v1/notifications/push/status${endpoint ? `?endpoint=${encodeURIComponent(endpoint)}` : ''}`,
    );
    return {
      checked: true,
      supported: true,
      permission,
      serverConfigured: status.serverConfigured,
      activeOnDevice: permission === 'granted' && Boolean(endpoint) && status.activeOnDevice,
      activeDevicesCount: status.activeDevicesCount,
    };
  } catch (err) {
    return {
      checked: true,
      supported: true,
      permission,
      serverConfigured: false,
      activeOnDevice: false,
      activeDevicesCount: 0,
      statusError: (err as Error)?.message || 'Unable to verify push status with server',
    };
  }
}

export async function subscribeDeviceToPush(deviceLabel?: string): Promise<boolean> {
  if (!isPushSupported()) {
    throw new Error('Push notifications are not supported on this browser.');
  }

  const keyResp = await apiRequest<{ publicKey: string | null; enabled: boolean }>(
    '/api/v1/notifications/vapid-public-key',
  );
  if (!keyResp.enabled || !keyResp.publicKey) {
    throw new Error('Push notifications are not configured on the server yet.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Notification permission was denied. Enable notifications in browser/site settings.');
  }

  const reg = await getReadyServiceWorker(6000);
  const applicationServerKey = urlBase64ToUint8Array(keyResp.publicKey) as BufferSource;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    });
  } else {
    const existingJson = sub.toJSON();
    if (!existingJson.keys?.p256dh || !existingJson.keys?.auth) {
      await sub.unsubscribe().catch(() => undefined);
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
    }
  }

  const json = sub.toJSON();
  await apiRequest('/api/v1/notifications/push/subscribe', {
    method: 'POST',
    body: JSON.stringify({
      endpoint: json.endpoint,
      keys: json.keys,
      deviceLabel: deviceLabel ?? navigator.platform,
    }),
  });
  return true;
}

export async function unsubscribeDeviceFromPush(): Promise<void> {
  if (!isPushSupported()) return;
  const reg = await getReadyServiceWorker(5000);
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return;
  await apiRequest('/api/v1/notifications/push/unsubscribe', {
    method: 'POST',
    body: JSON.stringify({ endpoint: sub.endpoint }),
  }).catch(() => undefined);
  await sub.unsubscribe().catch(() => undefined);
}

export async function sendTestPushAlert(): Promise<{ sent: number; failed: number; reason?: string }> {
  let endpoint = '';
  if (isPushSupported()) {
    try {
      const reg = await getReadyServiceWorker(4000);
      const sub = await reg.pushManager.getSubscription();
      endpoint = sub?.endpoint ?? '';
    } catch {
      endpoint = '';
    }
  }
  return apiRequest<{ sent: number; failed: number; reason?: string }>(
    '/api/v1/notifications/push/test',
    {
      method: 'POST',
      body: JSON.stringify({ endpoint: endpoint || undefined }),
    },
  );
}

/**
 * Displays a native OS/Android notification via the active Service Worker when permission
 * is granted, keeping foreground SSE alerts consistent with background Web Push notifications.
 */
export async function showLocalAppNotification(params: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    !('serviceWorker' in navigator) ||
    Notification.permission !== 'granted'
  ) {
    return false;
  }
  try {
    const reg = await getReadyServiceWorker(3000);
    await reg.showNotification(params.title, {
      body: params.body,
      icon: '/icon-192.png',
      badge: '/badge-mono.png',
      tag: params.tag ?? `kalaa-${Date.now()}`,
      renotify: false,
      data: { url: params.url ?? '/' },
    } as NotificationOptions);
    return true;
  } catch {
    return false;
  }
}
