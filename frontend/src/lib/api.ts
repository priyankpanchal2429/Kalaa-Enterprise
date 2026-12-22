const rawApiBase = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';
// On Vercel, always use same-origin /api/* rewrites so HttpOnly refresh cookies are first-party on iOS/Safari.
const isVercelHost =
  typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app');
const API_BASE = isVercelHost ? '' : rawApiBase;

let inMemoryAccessToken: string | null = null;
let refreshPromise: Promise<{ accessToken: string; user?: unknown; status: number } | null> | null = null;
let onSessionExpiredCb: (() => void) | null = null;
let onTokenClearedCb: (() => void) | null = null;

export function setOnSessionExpired(cb: (() => void) | null): void {
  onSessionExpiredCb = cb;
}

export function setOnTokenCleared(cb: (() => void) | null): void {
  onTokenClearedCb = cb;
}

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
  if (!token) onTokenClearedCb?.();
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function getAppPortal(): 'admin' | 'customer' {
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
    return 'admin';
  }
  return 'customer';
}

export function getApiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, message: string, code = 'ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/** Single-flight refresh shared by AppContext and API retries with transient cold-start resilience. */
export async function performSilentRefresh(): Promise<{
  accessToken: string;
  user?: unknown;
  status: number;
} | null> {
  if (!refreshPromise) {
    const attemptRefresh = async () =>
      fetch(getApiUrl('/api/v1/auth/refresh'), {
        method: 'POST',
        headers: { 'X-App-Portal': getAppPortal() },
        credentials: 'include',
      });

    refreshPromise = (async () => {
      try {
        let res = await attemptRefresh();
        if (res.status >= 500 || res.status === 429) {
          await new Promise((r) => setTimeout(r, 1200));
          res = await attemptRefresh();
        }
        if (!res.ok) return { accessToken: '', status: res.status };
        const json = await res.json();
        const token = json?.data?.accessToken as string | undefined;
        if (!token) return { accessToken: '', status: 401 };
        inMemoryAccessToken = token;
        return { accessToken: token, user: json?.data?.user, status: res.status };
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

async function silentRefresh(): Promise<{ accessToken: string | null; expired: boolean }> {
  const result = await performSilentRefresh();
  if (!result) return { accessToken: null, expired: false };
  if (result.accessToken) return { accessToken: result.accessToken, expired: false };
  return { accessToken: null, expired: result.status === 401 };
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { idempotencyKey?: string; skipAuthRetry?: boolean } = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-App-Portal', getAppPortal());
  const usedToken = inMemoryAccessToken;
  if (usedToken) {
    headers.set('Authorization', `Bearer ${usedToken}`);
  }
  if (options.idempotencyKey) {
    headers.set('Idempotency-Key', options.idempotencyKey);
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const doFetch = () =>
    fetch(getApiUrl(path), {
      ...options,
      headers,
      credentials: 'include',
    });

  let res = await doFetch();

  if (res.status === 401 && !options.skipAuthRetry && !path.includes('/auth/')) {
    // If another concurrent call already updated the access token while this request was in flight, retry once directly
    if (inMemoryAccessToken && inMemoryAccessToken !== usedToken) {
      headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
      res = await doFetch();
    } else {
      const refreshed = await silentRefresh();
      if (refreshed.accessToken) {
        headers.set('Authorization', `Bearer ${refreshed.accessToken}`);
        res = await doFetch();
      } else if (refreshed.expired) {
        inMemoryAccessToken = null;
        onSessionExpiredCb?.();
      }
    }
  }

  if (!res.ok) {
    let payload: { message?: string; code?: string; details?: unknown } = {};
    try {
      payload = await res.json();
    } catch {
      // Non-JSON error response
    }
    throw new ApiError(
      res.status,
      payload.message ?? `Request failed (${res.status})`,
      payload.code ?? 'HTTP_ERROR',
      payload.details,
    );
  }

  const json = await res.json();
  return json.data as T;
}

export async function downloadAuthorizedFile(path: string, filename: string): Promise<void> {
  const buildFetch = () => {
    const headers = new Headers();
    headers.set('X-App-Portal', getAppPortal());
    if (inMemoryAccessToken) headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
    return fetch(getApiUrl(path), { headers, credentials: 'include' });
  };

  const usedToken = inMemoryAccessToken;
  let res = await buildFetch();
  if (res.status === 401) {
    if (inMemoryAccessToken && inMemoryAccessToken !== usedToken) {
      res = await buildFetch();
    } else {
      const refreshed = await silentRefresh();
      if (refreshed.accessToken) {
        res = await buildFetch();
      } else if (refreshed.expired) {
        inMemoryAccessToken = null;
        onSessionExpiredCb?.();
        throw new ApiError(401, 'Session expired. Please sign in again.', 'UNAUTHORIZED');
      } else {
        throw new ApiError(503, 'Server temporarily unavailable. Please retry.', 'SERVICE_UNAVAILABLE');
      }
    }
  }

  if (!res.ok) {
    let payload: { message?: string; code?: string } = {};
    try {
      payload = await res.json();
    } catch {
      // Non-JSON response
    }
    throw new ApiError(
      res.status,
      payload.message ?? `Failed to download file (${res.status})`,
      payload.code ?? 'HTTP_ERROR',
    );
  }

  const rawBlob = await res.blob();
  const mimeType = rawBlob.type || 'application/pdf';
  const blob = new Blob([rawBlob], { type: mimeType });
  await saveBlobAsFile(blob, filename);
}

/** Saves or shares a Blob safely across desktop, Android Chrome, and standalone iOS PWAs. */
export async function saveBlobAsFile(blob: Blob, filename: string): Promise<void> {
  const mimeType = blob.type || 'application/pdf';
  const isIos =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true);

  if (isIos && isStandalone && typeof navigator.share === 'function') {
    const file = new File([blob], filename, { type: mimeType });
    const navWithShare = navigator as Navigator & {
      canShare?: (data?: ShareData) => boolean;
    };
    if (navWithShare.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: filename });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
  }

  const url = URL.createObjectURL(blob);
  if (isIos && isStandalone) {
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return;
  }

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Defer revocation so mobile DownloadManager reads the blob before cleanup
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
