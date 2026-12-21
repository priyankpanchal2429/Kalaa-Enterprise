const rawApiBase = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';
// On Vercel, always use same-origin /api/* rewrites so HttpOnly refresh cookies are first-party on iOS/Safari.
const isVercelHost =
  typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app');
const API_BASE = isVercelHost ? '' : rawApiBase;

let inMemoryAccessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
let onSessionExpiredCb: (() => void) | null = null;

export function setOnSessionExpired(cb: (() => void) | null): void {
  onSessionExpiredCb = cb;
}

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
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

async function silentRefresh(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = fetch(getApiUrl('/api/v1/auth/refresh'), {
      method: 'POST',
      credentials: 'include',
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const json = await res.json();
        const token = json?.data?.accessToken as string | undefined;
        inMemoryAccessToken = token ?? null;
        return inMemoryAccessToken;
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { idempotencyKey?: string; skipAuthRetry?: boolean } = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (inMemoryAccessToken) {
    headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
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
    const newToken = await silentRefresh();
    if (newToken) {
      headers.set('Authorization', `Bearer ${newToken}`);
      res = await doFetch();
    } else {
      inMemoryAccessToken = null;
      onSessionExpiredCb?.();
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
  const headers = new Headers();
  if (inMemoryAccessToken) headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
  const res = await fetch(getApiUrl(path), { headers, credentials: 'include' });
  if (!res.ok) {
    throw new ApiError(res.status, 'Failed to download file');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
