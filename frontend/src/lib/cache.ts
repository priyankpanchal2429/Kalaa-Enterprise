import { apiRequest, setOnTokenCleared } from './api';

interface CacheEntry<T> {
  data: T;
  updatedAt: number;
}

const dataCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();
const warmedRoles = new Set<string>();

/** Read synchronously from the session query cache. */
export function getCachedData<T>(key: string): T | undefined {
  return dataCache.get(key)?.data as T | undefined;
}

/** Update or seed the session query cache. */
export function setCachedData<T>(key: string, data: T): void {
  dataCache.set(key, { data, updatedAt: Date.now() });
}

/** Remove matching cached entries (prefix match) or all entries when omitted. */
export function invalidateCache(prefix?: string): void {
  if (!prefix) {
    dataCache.clear();
    inFlightRequests.clear();
    warmedRoles.clear();
    return;
  }
  for (const key of dataCache.keys()) {
    if (key.startsWith(prefix)) {
      dataCache.delete(key);
    }
  }
}

/** Clear all cached session data immediately on logout or auth expiry. */
export function clearCache(): void {
  dataCache.clear();
  inFlightRequests.clear();
  warmedRoles.clear();
}

setOnTokenCleared(clearCache);

/**
 * Fetch and cache a GET resource with in-flight deduplication.
 * When force=false and an entry exists within staleMs, returns cached data immediately.
 */
export async function fetchWithCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  opts: { force?: boolean; staleMs?: number } = {},
): Promise<T> {
  const existing = dataCache.get(key) as CacheEntry<T> | undefined;
  if (!opts.force && existing) {
    const age = Date.now() - existing.updatedAt;
    if (opts.staleMs === undefined || age < opts.staleMs) {
      return existing.data;
    }
  }

  const pending = inFlightRequests.get(key) as Promise<T> | undefined;
  if (pending) return pending;

  const req = fetcher()
    .then((result) => {
      setCachedData(key, result);
      return result;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, req);
  return req;
}

/** Silently prefetch a key if absent or older than staleMs. */
export function prefetchKey<T>(
  key: string,
  fetcher: () => Promise<T>,
  staleMs = 20_000,
): void {
  const existing = dataCache.get(key);
  if (existing && Date.now() - existing.updatedAt < staleMs) return;
  void fetchWithCache(key, fetcher, { force: true }).catch(() => undefined);
}

/** Prefetch the primary GET endpoint(s) for a target route before navigation finishes. */
export function prefetchRoute(path: string): void {
  const cleanPath = path.split('?')[0] ?? '';

  if (cleanPath === '/admin') {
    prefetchKey('admin:dashboard', () => apiRequest('/api/v1/settings/dashboard'));
    return;
  }
  if (cleanPath === '/admin/orders') {
    prefetchKey('admin:orders:ALL', () => apiRequest('/api/v1/orders'));
    return;
  }
  if (cleanPath === '/admin/products') {
    prefetchKey('admin:products', () =>
      Promise.all([
        apiRequest('/api/v1/catalog/categories?includeInactive=true'),
        apiRequest('/api/v1/catalog/products?includeInactive=true'),
      ]),
    );
    return;
  }
  if (cleanPath === '/admin/customers') {
    prefetchKey('admin:customers:', () => apiRequest('/api/v1/customers'));
    return;
  }
  if (cleanPath === '/admin/payments') {
    prefetchKey('admin:payments:highest', () =>
      Promise.all([
        apiRequest('/api/v1/finance/outstanding?sort=highest'),
        apiRequest('/api/v1/customers?status=APPROVED'),
        apiRequest('/api/v1/finance/payments'),
      ]),
    );
    return;
  }
  if (cleanPath === '/admin/settings') {
    prefetchKey('admin:settings', () => apiRequest('/api/v1/settings'));
    prefetchKey('auth:sessions', () => apiRequest('/api/v1/auth/sessions'));
    return;
  }

  if (cleanPath === '/customer') {
    prefetchKey('customer:home', () => apiRequest('/api/v1/finance/customer/summary'));
    return;
  }
  if (cleanPath === '/customer/products') {
    prefetchKey('customer:products:::name_asc', () =>
      Promise.all([
        apiRequest('/api/v1/catalog/categories'),
        apiRequest('/api/v1/catalog/products?sort=name_asc'),
      ]),
    );
    return;
  }
  if (cleanPath === '/customer/orders') {
    prefetchKey('customer:orders:ALL', () => apiRequest('/api/v1/orders'));
    return;
  }
  if (cleanPath.startsWith('/customer/orders/')) {
    const id = cleanPath.slice('/customer/orders/'.length);
    if (id) {
      prefetchKey(`customer:order:${id}`, () => apiRequest(`/api/v1/orders/${id}`));
    }
    return;
  }
  if (cleanPath === '/customer/payments') {
    prefetchKey('customer:ledger', () => apiRequest('/api/v1/finance/customer/ledger'));
    return;
  }
  if (cleanPath === '/customer/profile') {
    prefetchKey('customer:notifications', () => apiRequest('/api/v1/notifications'));
    prefetchKey('auth:sessions', () => apiRequest('/api/v1/auth/sessions'));
  }
}

/** Background-warm sibling tabs once per session so tab changes feel instant. */
export function warmRoleRoutes(role: 'SUPER_ADMIN' | 'CUSTOMER'): void {
  if (warmedRoles.has(role)) return;
  warmedRoles.add(role);

  const routes =
    role === 'SUPER_ADMIN'
      ? ['/admin/orders', '/admin/products', '/admin/customers', '/admin/payments', '/admin/settings']
      : ['/customer/products', '/customer/orders', '/customer/payments', '/customer/profile'];

  const run = () => {
    routes.forEach((r) => prefetchRoute(r));
  };

  if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
    (window as Window & { requestIdleCallback: (cb: () => void) => number }).requestIdleCallback(
      run,
    );
  } else {
    setTimeout(run, 350);
  }
}
