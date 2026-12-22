import { describe, it, expect, beforeEach, vi } from 'vitest';
import { IncomingMessage, ServerResponse } from 'node:http';
import { PassThrough } from 'node:stream';
import type { Express } from 'express';
import { ROLES } from '@kalaa/shared';

// Ensure test env secrets exist before importing app/env
process.env.NODE_ENV = 'test';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_at_least_32_characters_long_01';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_at_least_32_characters_long_02';
process.env.DATA_ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/kalaa_test';

// Mock Mongoose models & push transport so route/middleware integration runs cleanly without sockets or DB
const mockCustomerFind = vi.fn(() => ({
  sort: vi.fn(() => ({
    limit: vi.fn(() => ({
      lean: vi.fn(async () => []),
    })),
  })),
}));

vi.mock('../src/database/models/users.model.js', () => ({
  AdminModel: {
    findById: vi.fn(),
    findOne: vi.fn(),
    updateOne: vi.fn(),
  },
  CustomerModel: {
    find: mockCustomerFind,
    findById: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
    updateOne: vi.fn(),
    create: vi.fn(),
  },
}));

vi.mock('../src/database/models/system.model.js', () => ({
  NotificationModel: {
    find: vi.fn(() => ({
      sort: vi.fn(() => ({
        limit: vi.fn(() => ({
          lean: vi.fn(async () => []),
        })),
      })),
    })),
    countDocuments: vi.fn(async () => 0),
    create: vi.fn(),
    updateOne: vi.fn(),
    updateMany: vi.fn(),
  },
  PushSubscriptionModel: {
    find: vi.fn(async () => []),
    findOneAndUpdate: vi.fn(),
    deleteMany: vi.fn(),
    deleteOne: vi.fn(),
    countDocuments: vi.fn(async () => 0),
    updateOne: vi.fn(),
  },
  BusinessSettingsModel: {
    findOneAndUpdate: vi.fn(async () => ({
      companyName: 'Kalaa Enterprise',
      address: 'Ahmedabad',
      mobile: '9876543210',
      whatsappNumber: '9876543210',
      gstNumber: '',
      defaultGstRateBps: 1800,
      allowSelfRegistration: true,
    })),
  },
  AuditLogModel: { create: vi.fn() },
  CounterModel: { findOneAndUpdate: vi.fn() },
  MessageLogModel: { create: vi.fn() },
}));

const mockOrderSelect = vi.fn(() => ({
  sort: vi.fn(() => ({
    limit: vi.fn(() => ({
      lean: vi.fn(async () => []),
    })),
  })),
}));

const mockOrderFind = vi.fn(() => ({
  select: mockOrderSelect,
}));

vi.mock('../src/database/models/orders.model.js', () => ({
  OrderModel: {
    find: mockOrderFind,
    findOne: vi.fn(() => ({ select: vi.fn(() => ({ lean: vi.fn(async () => null) })) })),
    findById: vi.fn(),
    findOneAndUpdate: vi.fn(),
    updateOne: vi.fn(),
    countDocuments: vi.fn(async () => 0),
    aggregate: vi.fn(async () => []),
  },
  OrderItemModel: {
    find: vi.fn(),
    findOne: vi.fn(),
    insertMany: vi.fn(),
  },
  DeliveryModel: {
    find: vi.fn(),
    create: vi.fn(),
  },
}));

vi.mock('../src/config/webpush.js', () => ({
  isWebPushConfigured: false,
  webpush: { sendNotification: vi.fn() },
}));

const { createApp } = await import('../src/app.js');
const {
  signAccessToken,
  revokeAccessTokensForUser,
  getRefreshTokenFromRequest,
  getPortalCookieName,
  ADMIN_REFRESH_COOKIE_NAME,
  CUSTOMER_REFRESH_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
} = await import('../src/utils/tokens.js');

/** Dispatches an HTTP request directly into Express in-process using in-memory streams. */
async function invokeApp(
  app: Express,
  opts: {
    method: string;
    path: string;
    headers?: Record<string, string>;
    body?: unknown;
  },
): Promise<{ status: number; body: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const stream = new PassThrough() as PassThrough & {
      remoteAddress: string;
      writable: boolean;
      cork: () => void;
      uncork: () => void;
      setTimeout: () => void;
      destroy: () => PassThrough;
    };
    stream.remoteAddress = '127.0.0.1';
    stream.writable = true;
    stream.cork = () => undefined;
    stream.uncork = () => undefined;
    stream.setTimeout = () => undefined;

    const req = new IncomingMessage(stream as never);
    req.method = opts.method;
    req.url = opts.path;
    const rawBody = opts.body !== undefined ? JSON.stringify(opts.body) : '';
    const headers: Record<string, string> = {
      host: 'localhost:5000',
      'x-forwarded-for': '127.0.0.1',
      ...(opts.headers ?? {}),
    };
    if (opts.body !== undefined) {
      headers['content-type'] = 'application/json';
      headers['content-length'] = String(Buffer.byteLength(rawBody));
    }
    req.headers = headers;

    const chunks: Buffer[] = [];
    const res = new ServerResponse(req);
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = ((chunk: unknown, ...rest: unknown[]) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      return (origWrite as (...a: unknown[]) => boolean)(chunk, ...rest);
    }) as typeof res.write;

    res.end = ((chunk?: unknown, ...rest: unknown[]) => {
      if (chunk && typeof chunk !== 'function') {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      const text = Buffer.concat(chunks).toString('utf8');
      let parsed: Record<string, unknown> = {};
      try {
        parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        parsed = { raw: text };
      }
      resolve({ status: res.statusCode, body: parsed });
      return (origEnd as (...a: unknown[]) => ServerResponse)(chunk, ...rest);
    }) as typeof res.end;

    res.on('error', reject);
    app(req, res);
    if (rawBody) req.push(rawBody);
    req.push(null);
  });
}

describe('Express API Integration: Auth, Portal Isolation & Validation', () => {
  const app = createApp();
  const adminToken = signAccessToken({
    sub: '507f1f77bcf86cd799439011',
    role: ROLES.SUPER_ADMIN,
    name: 'Admin User',
  });
  const customerToken = signAccessToken({
    sub: '507f1f77bcf86cd799439022',
    role: ROLES.CUSTOMER,
    name: 'Rajesh Engineering',
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('serves /healthz cleanly without auth', async () => {
    const res = await invokeApp(app, { method: 'GET', path: '/healthz' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', service: 'kalaa-enterprise-api' });
  });

  it('rejects unauthenticated access to protected endpoints', async () => {
    const res = await invokeApp(app, { method: 'GET', path: '/api/v1/customers' });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('blocks customers from admin-only endpoints (403 FORBIDDEN)', async () => {
    const [customersRes, settingsRes] = await Promise.all([
      invokeApp(app, {
        method: 'GET',
        path: '/api/v1/customers',
        headers: { authorization: `Bearer ${customerToken}` },
      }),
      invokeApp(app, {
        method: 'PATCH',
        path: '/api/v1/settings',
        headers: { authorization: `Bearer ${customerToken}` },
        body: { companyName: 'Hijacked' },
      }),
    ]);

    expect(customersRes.status).toBe(403);
    expect(settingsRes.status).toBe(403);
  });

  it('blocks admins from customer-only order/ledger endpoints (403 FORBIDDEN)', async () => {
    const [orderRes, summaryRes] = await Promise.all([
      invokeApp(app, {
        method: 'POST',
        path: '/api/v1/orders',
        headers: { authorization: `Bearer ${adminToken}` },
        body: { items: [] },
      }),
      invokeApp(app, {
        method: 'GET',
        path: '/api/v1/finance/customer/summary',
        headers: { authorization: `Bearer ${adminToken}` },
      }),
    ]);

    expect(orderRes.status).toBe(403);
    expect(summaryRes.status).toBe(403);
  });

  it('immediately rejects revoked access tokens with SESSION_REVOKED (401)', async () => {
    const pastIatSec = Math.floor(Date.now() / 1000) - 5;
    const oldToken = signAccessToken({
      sub: '507f1f77bcf86cd799439099',
      role: ROLES.CUSTOMER,
      name: 'Suspended User',
      iat: pastIatSec,
    });
    revokeAccessTokensForUser('507f1f77bcf86cd799439099');

    const res = await invokeApp(app, {
      method: 'GET',
      path: '/api/v1/notifications',
      headers: { authorization: `Bearer ${oldToken}` },
    });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('SESSION_REVOKED');
  });

  it('keeps Admin and Customer refresh cookies strictly isolated by X-App-Portal header', () => {
    const cookies = {
      [ADMIN_REFRESH_COOKIE_NAME]: 'admin-refresh-token',
      [CUSTOMER_REFRESH_COOKIE_NAME]: 'customer-refresh-token',
      [REFRESH_COOKIE_NAME]: 'legacy-token',
    };

    const adminReq = { headers: { 'x-app-portal': 'admin' }, cookies } as never;
    const customerReq = { headers: { 'x-app-portal': 'customer' }, cookies } as never;

    expect(getPortalCookieName(adminReq)).toBe(ADMIN_REFRESH_COOKIE_NAME);
    expect(getPortalCookieName(customerReq)).toBe(CUSTOMER_REFRESH_COOKIE_NAME);
    expect(getRefreshTokenFromRequest(adminReq)).toBe('admin-refresh-token');
    expect(getRefreshTokenFromRequest(customerReq)).toBe('customer-refresh-token');
  });

  it('validates cancel reason body via cancelOrderSchema on POST /api/v1/orders/:id/cancel', async () => {
    const res = await invokeApp(app, {
      method: 'POST',
      path: '/api/v1/orders/507f1f77bcf86cd799439033/cancel',
      headers: { authorization: `Bearer ${customerToken}` },
      body: { reason: 'a'.repeat(501) },
    });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('rejects malformed ObjectId route params cleanly with 400 instead of 500 CastError', async () => {
    const res = await invokeApp(app, {
      method: 'POST',
      path: '/api/v1/customers/not-a-valid-objectid/reset-password',
      headers: { authorization: `Bearer ${adminToken}` },
      body: { newPassword: 'ValidPassword123' },
    });

    expect(res.status).toBe(400);
  });

  it('escapes regex metacharacters cleanly in customer search queries', async () => {
    const res = await invokeApp(app, {
      method: 'GET',
      path: '/api/v1/customers?q=a%2Bb(.*)',
      headers: { authorization: `Bearer ${adminToken}` },
    });

    expect(res.status).toBe(200);
    expect(mockCustomerFind).toHaveBeenCalledTimes(1);
    const filterArg = (mockCustomerFind.mock.calls as unknown[][])[0][0] as {
      $or: Array<Record<string, { $regex: string; $options: string }>>;
    };
    expect(filterArg.$or).toBeDefined();
    expect(filterArg.$or[0].name).toEqual({
      $regex: 'a\\+b\\(\\.\\*\\)',
      $options: 'i',
    });
  });

  it('returns clear unconfigured failure reason on POST /api/v1/notifications/push/test when VAPID keys are absent', async () => {
    const res = await invokeApp(app, {
      method: 'POST',
      path: '/api/v1/notifications/push/test',
      headers: { authorization: `Bearer ${adminToken}` },
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      sent: 0,
      failed: 0,
    });
    expect(String((res.body.data as { reason?: string })?.reason ?? '')).toMatch(/VAPID/i);
  });

  it('scopes GET /api/v1/orders by role, supports expanded search & status, and strips internalNotes for customers', async () => {
    const adminRes = await invokeApp(app, {
      method: 'GET',
      path: '/api/v1/orders?status=READY_FOR_DISPATCH&q=98765',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(adminRes.status).toBe(200);
    const adminFilter = (mockOrderFind.mock.calls as unknown[][])[0][0] as Record<string, unknown>;
    expect(adminFilter.status).toBe('READY_FOR_DISPATCH');
    expect(adminFilter.customerId).toBeUndefined();
    expect(JSON.stringify(adminFilter.$or)).toContain('customerSnapshot.mobile');
    expect(JSON.stringify(adminFilter.$or)).toContain('customerSnapshot.customerCode');
    expect((mockOrderSelect.mock.calls as unknown[][])[0][0]).toBe('');

    const custRes = await invokeApp(app, {
      method: 'GET',
      path: '/api/v1/orders?status=NEW_ORDER&q=urgent',
      headers: { authorization: `Bearer ${customerToken}` },
    });
    expect(custRes.status).toBe(200);
    const custFilter = (mockOrderFind.mock.calls as unknown[][])[1][0] as Record<string, unknown>;
    expect(custFilter.customerId).toBe('507f1f77bcf86cd799439022');
    expect(custFilter.status).toBe('NEW_ORDER');
    expect(JSON.stringify(custFilter.$or)).toContain('customerNotes');
    expect((mockOrderSelect.mock.calls as unknown[][])[1][0]).toBe('-internalNotes');
  });

  it('blocks customers from admin-only order item/status/delivery mutations (403 FORBIDDEN)', async () => {
    const [itemsRes, statusRes, deliveryRes] = await Promise.all([
      invokeApp(app, {
        method: 'PATCH',
        path: '/api/v1/orders/507f1f77bcf86cd799439033/items',
        headers: { authorization: `Bearer ${customerToken}` },
        body: {
          items: [
            {
              orderItemId: '507f1f77bcf86cd799439044',
              orderedQty: 5,
              unitPricePaise: 15000,
            },
          ],
        },
      }),
      invokeApp(app, {
        method: 'PATCH',
        path: '/api/v1/orders/507f1f77bcf86cd799439033/status',
        headers: { authorization: `Bearer ${customerToken}` },
        body: { status: 'CONFIRMED' },
      }),
      invokeApp(app, {
        method: 'POST',
        path: '/api/v1/orders/507f1f77bcf86cd799439033/deliveries',
        headers: { authorization: `Bearer ${customerToken}` },
        body: {
          deliveryDate: '2026-12-22',
          items: [
            {
              orderItemId: '507f1f77bcf86cd799439044',
              dispatchedQty: 1,
              deliveredQty: 1,
            },
          ],
        },
      }),
    ]);

    expect(itemsRes.status).toBe(403);
    expect(statusRes.status).toBe(403);
    expect(deliveryRes.status).toBe(403);
  });

  it('validates PATCH /api/v1/orders/:id/items payload via adminUpdateOrderItemsSchema', async () => {
    const res = await invokeApp(app, {
      method: 'PATCH',
      path: '/api/v1/orders/507f1f77bcf86cd799439033/items',
      headers: { authorization: `Bearer ${adminToken}` },
      body: {
        items: [
          {
            orderItemId: '507f1f77bcf86cd799439044',
            orderedQty: 0,
            unitPricePaise: -500,
          },
        ],
      },
    });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });
});
