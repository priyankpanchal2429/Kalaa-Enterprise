import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { formatINR, rupeesToPaise } from '@kalaa/shared';
import { ApiError, getAccessToken, getApiUrl, setAccessToken } from '../src/lib/api';
import { isIosDevice, isPushSupported, isStandalonePwa } from '../src/lib/push';
import { orderStatusTone } from '../src/components/ui';

describe('Frontend API client helpers', () => {
  beforeEach(() => {
    setAccessToken(null);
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

  it('detects iOS user agents accurately', () => {
    Object.defineProperty(globalThis, 'navigator', {
      value: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' },
      configurable: true,
    });
    expect(isIosDevice()).toBe(true);

    Object.defineProperty(globalThis, 'navigator', {
      value: { userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9)' },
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
});
