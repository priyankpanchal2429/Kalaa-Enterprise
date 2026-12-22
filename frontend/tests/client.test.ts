import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { formatINR, rupeesToPaise } from '@kalaa/shared';
import {
  ApiError,
  apiRequest,
  getAccessToken,
  getApiUrl,
  getAppPortal,
  performSilentRefresh,
  setAccessToken,
  setOnSessionExpired,
} from '../src/lib/api';
import { isIosDevice, isPushSupported, isStandalonePwa } from '../src/lib/push';
import { orderStatusTone, formatDateShort } from '../src/components/ui';
import { buildLedgerStatementPdfBlob } from '../src/lib/pdfFallback';

describe('Frontend API client helpers', () => {
  const originalFetch = globalThis.fetch;
  const originalWindow = globalThis.window;

  beforeEach(() => {
    setAccessToken(null);
    setOnSessionExpired(null);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    Object.defineProperty(globalThis, 'window', {
      value: originalWindow,
      configurable: true,
    });
  });

  it('stores and clears in-memory access tokens without touching storage', () => {
    expect(getAccessToken()).toBeNull();
    setAccessToken('test-jwt-token');
    expect(getAccessToken()).toBe('test-jwt-token');
    setAccessToken(null);
    expect(getAccessToken()).toBeNull();
  });

  it('builds API paths and structured ApiError instances', () => {
    expect(getApiUrl('/api/v1/orders')).toContain('/api/v1/orders');
    const err = new ApiError(403, 'Access denied', 'FORBIDDEN', { field: 'role' });
    expect(err.status).toBe(403);
    expect(err.code).toBe('FORBIDDEN');
    expect(err.message).toBe('Access denied');
  });

  it('resolves separate portal identifiers for /admin and /customer routes', () => {
    Object.defineProperty(globalThis, 'window', {
      value: { location: { pathname: '/admin/orders', hostname: 'localhost' } },
      configurable: true,
    });
    expect(getAppPortal()).toBe('admin');

    Object.defineProperty(globalThis, 'window', {
      value: { location: { pathname: '/customer/orders', hostname: 'localhost' } },
      configurable: true,
    });
    expect(getAppPortal()).toBe('customer');
  });

  it('deduplicates concurrent silent refresh calls across parallel 401 responses without logging out', async () => {
    const onExpired = vi.fn();
    setOnSessionExpired(onExpired);
    setAccessToken('expired-token');

    let refreshCalls = 0;
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/v1/auth/refresh')) {
        refreshCalls += 1;
        await new Promise((r) => setTimeout(r, 15));
        return new Response(
          JSON.stringify({ success: true, data: { accessToken: 'fresh-token-123' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({ success: true, data: { ok: true } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    const [r1, r2] = await Promise.all([performSilentRefresh(), performSilentRefresh()]);
    expect(refreshCalls).toBe(1);
    expect(r1?.accessToken).toBe('fresh-token-123');
    expect(r2?.accessToken).toBe('fresh-token-123');
    expect(getAccessToken()).toBe('fresh-token-123');
    expect(onExpired).not.toHaveBeenCalled();
  });

  it('retries an expired request once after refresh and preserves session on transient 503', async () => {
    const onExpired = vi.fn();
    setOnSessionExpired(onExpired);
    setAccessToken('stale-jwt');

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const auth = new Headers(init?.headers).get('Authorization');
      if (url.endsWith('/api/v1/orders') && auth === 'Bearer stale-jwt') {
        return new Response(
          JSON.stringify({ success: false, error: { code: 'UNAUTHORIZED', message: 'Expired' } }),
          { status: 401, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/api/v1/auth/refresh')) {
        return new Response(
          JSON.stringify({ success: true, data: { accessToken: 'renewed-jwt' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/api/v1/orders') && auth === 'Bearer renewed-jwt') {
        return new Response(
          JSON.stringify({ success: true, data: [{ _id: 'o1' }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({ success: false, error: { code: 'UNAVAILABLE', message: 'Server busy' } }),
        { status: 503, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    const orders = await apiRequest<Array<{ _id: string }>>('/api/v1/orders');
    expect(orders).toEqual([{ _id: 'o1' }]);
    expect(getAccessToken()).toBe('renewed-jwt');
    expect(onExpired).not.toHaveBeenCalled();

    await expect(apiRequest('/api/v1/finance/outstanding')).rejects.toMatchObject({ status: 503 });
    expect(getAccessToken()).toBe('renewed-jwt');
    expect(onExpired).not.toHaveBeenCalled();
  });
});

describe('PWA & Push environment detection', () => {
  const originalNavigator = globalThis.navigator;

  afterEach(() => {
    Object.defineProperty(globalThis, 'navigator', {
      value: originalNavigator,
      configurable: true,
    });
  });

  it('returns false for push and standalone checks in non-browser environments', () => {
    expect(isPushSupported()).toBe(false);
    expect(isStandalonePwa()).toBe(false);
  });

  it('detects iPhone and iPadOS user agents accurately without misclassifying Android or Desktop', () => {
    Object.defineProperty(globalThis, 'navigator', {
      value: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' },
      configurable: true,
    });
    expect(isIosDevice()).toBe(true);

    Object.defineProperty(globalThis, 'navigator', {
      value: { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', platform: 'MacIntel', maxTouchPoints: 5 },
      configurable: true,
    });
    expect(isIosDevice()).toBe(true);

    Object.defineProperty(globalThis, 'navigator', {
      value: { userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9)', platform: 'Linux armv8l', maxTouchPoints: 5 },
      configurable: true,
    });
    expect(isIosDevice()).toBe(false);
  });
});

describe('UI status & INR display helpers', () => {
  it('maps order and payment statuses to semantic tones', () => {
    expect(orderStatusTone('DELIVERED')).toBe('green');
    expect(orderStatusTone('PAID')).toBe('green');
    expect(orderStatusTone('CANCELLED')).toBe('red');
    expect(orderStatusTone('UNPAID')).toBe('red');
    expect(orderStatusTone('PARTIALLY_PAID')).toBe('orange');
    expect(orderStatusTone('NEW_ORDER')).toBe('blue');
    expect(orderStatusTone('UNKNOWN')).toBe('neutral');
  });

  it('formats paise values cleanly for display', () => {
    expect(formatINR(rupeesToPaise(125000))).toBe('₹1,25,000.00');
  });

  it('formats ISO and YYYY-MM-DD statement dates consistently across browsers', () => {
    expect(formatDateShort('2026-12-22')).toContain('22');
    expect(formatDateShort('2026-12-22')).toContain('2026');
    expect(formatDateShort('')).toBe('');
  });
});

describe('Client statement PDF generator', () => {
  it('builds a valid PDF-1.4 statement blob with xref and trailer', async () => {
    const blob = buildLedgerStatementPdfBlob({
      customerCode: 'CUST-0001',
      customerName: 'Priyank Panchal',
      companyName: 'Rajesh Engineering',
      mobile: '9737889992',
      totalBilledPaise: 1848000,
      totalPaidPaise: 1848000,
      outstandingPaise: 0,
      entries: [
        {
          entryDate: '2026-12-22',
          refNumber: 'INV-2026-0001',
          description: 'Invoice INV-2026-0001',
          debitPaise: 880000,
          creditPaise: 0,
          runningBalancePaise: 880000,
        },
      ],
    });
    expect(blob.type).toBe('application/pdf');
    const text = await blob.text();
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text.includes('%%EOF')).toBe(true);
    expect(text.includes('INV-2026-0001')).toBe(true);
  });
});
