/* Kalaa Enterprise Service Worker
 * SECURITY RULE: NEVER cache /api/* responses or sensitive financial data.
 * Uses NETWORK-FIRST for HTML & assets so mobile PWAs immediately pick up new deploys,
 * falling back to cache/offline.html only when offline.
 */

const SHELL_CACHE = 'ke-shell-v13';
const STATIC_ASSETS = [
  '/offline.html',
  '/manifest.webmanifest',
  '/manifest-admin.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/maskable-icon-512.png',
  '/badge-mono.png',
  '/logo-light-192.png',
  '/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Never cache API calls, non-GET requests, or cross-origin requests
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/')
  ) {
    return;
  }

  // Navigation requests: network first, fallback to offline.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-store' }).catch(() => caches.match('/offline.html')),
    );
    return;
  }

  // Version-check HTML fetches must always bypass HTTP cache and never pollute SHELL_CACHE
  if (url.pathname.endsWith('.html') || url.searchParams.has('_')) {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }

  // Static assets: network-first so deploys appear immediately, cache fallback when offline
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
        }
        return res;
      })
      .catch(() => caches.match(request)),
  );
});

/* ─── Web Push Notifications ──────────────────────────────────────────────── */
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Kalaa Enterprise',
    body: 'You have a new update.',
    url: '/',
    tag: 'kalaa-enterprise',
    data: {},
  };
  try {
    if (event.data) {
      payload = { ...payload, ...event.data.json() };
    }
  } catch {
    if (event.data) payload.body = event.data.text();
  }

  const tag = payload.tag || payload.data?.notificationId || 'kalaa-enterprise';
  const targetUrl = payload.url || payload.data?.url || '/';

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icon-192.png',
      badge: '/badge-mono.png',
      vibrate: [160, 70, 160],
      timestamp: Date.now(),
      tag,
      renotify: true,
      data: { url: targetUrl, ...(payload.data || {}) },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetPath = event.notification.data?.url || '/';
  const targetUrl = new URL(targetPath, self.location.origin).href;
  const targetPortalPrefix = targetPath.startsWith('/admin')
    ? '/admin'
    : targetPath.startsWith('/customer')
      ? '/customer'
      : '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clients) => {
      for (const client of clients) {
        try {
          const clientPath = new URL(client.url).pathname;
          const samePortal =
            targetPortalPrefix === '/'
              ? client.url.startsWith(self.location.origin)
              : clientPath.startsWith(targetPortalPrefix);
          if (samePortal && 'focus' in client) {
            if ('navigate' in client) {
              await client.navigate(targetUrl).catch(() => undefined);
            }
            return client.focus();
          }
        } catch {
          // Ignore malformed client URL
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
