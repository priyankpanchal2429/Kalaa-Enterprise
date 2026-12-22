import crypto from 'node:crypto';
import { Router } from 'express';
import { ROLES, pushSubscriptionSchema } from '@kalaa/shared';
import { NotificationModel, PushSubscriptionModel } from '../../database/index.js';
import { env, isWebPushConfigured } from '../../config/env.js';
import { NotificationService } from '../../services/notification.service.js';
import { sseHub } from '../../realtime/sseHub.js';
import { requireAuth } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

export const notificationsRouter = Router();

/* ─── Public VAPID key (safe to expose) ───────────────────────────────────── */
notificationsRouter.get('/vapid-public-key', (_req, res) => {
  res.json({
    success: true,
    data: { publicKey: isWebPushConfigured ? env.VAPID_PUBLIC_KEY : null, enabled: isWebPushConfigured },
  });
});

notificationsRouter.use(requireAuth);

/* ─── Real-Time Server-Sent Events (SSE) Stream ───────────────────────────── */
notificationsRouter.get('/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const clientId = crypto.randomUUID();
  sseHub.addClient({
    id: clientId,
    userId: req.user!.sub,
    role: req.user!.role,
    res,
  });

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseHub.removeClient(clientId);
  });
});

/* ─── Notification History ────────────────────────────────────────────────── */
notificationsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const recipientType = req.user!.role === ROLES.SUPER_ADMIN ? 'ADMIN' : 'CUSTOMER';
    const notifications = await NotificationModel.find({
      recipientType,
      recipientId: req.user!.sub,
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.json({ success: true, data: { notifications, unreadCount } });
  }),
);

notificationsRouter.patch(
  '/:id/read',
  asyncHandler(async (req, res) => {
    const recipientType = req.user!.role === ROLES.SUPER_ADMIN ? 'ADMIN' : 'CUSTOMER';
    await NotificationModel.updateOne(
      { _id: req.params.id, recipientType, recipientId: req.user!.sub },
      { $set: { isRead: true, readAt: new Date() } },
    );
    res.json({ success: true });
  }),
);

notificationsRouter.post(
  '/read-all',
  asyncHandler(async (req, res) => {
    const recipientType = req.user!.role === ROLES.SUPER_ADMIN ? 'ADMIN' : 'CUSTOMER';
    await NotificationModel.updateMany(
      { recipientType, recipientId: req.user!.sub, isRead: false },
      { $set: { isRead: true, readAt: new Date() } },
    );
    res.json({ success: true });
  }),
);

/* ─── Push Subscription Management ────────────────────────────────────────── */
notificationsRouter.post(
  '/push/subscribe',
  validateBody(pushSubscriptionSchema),
  asyncHandler(async (req, res) => {
    const recipientType = req.user!.role === ROLES.SUPER_ADMIN ? 'ADMIN' : 'CUSTOMER';
    await PushSubscriptionModel.findOneAndUpdate(
      { endpoint: req.body.endpoint },
      {
        $set: {
          recipientType,
          recipientId: req.user!.sub,
          keys: req.body.keys,
          userAgent: req.headers['user-agent'],
          deviceLabel: req.body.deviceLabel ?? '',
          isActive: true,
          failureCount: 0,
        },
      },
      { upsert: true, new: true },
    );
    res.status(201).json({ success: true, message: 'Push notifications enabled on this device' });
  }),
);

notificationsRouter.get(
  '/push/status',
  asyncHandler(async (req, res) => {
    const recipientType = req.user!.role === ROLES.SUPER_ADMIN ? 'ADMIN' : 'CUSTOMER';
    const endpoint = typeof req.query.endpoint === 'string' ? req.query.endpoint : '';
    const [activeDevicesCount, matchingSub] = await Promise.all([
      PushSubscriptionModel.countDocuments({
        recipientType,
        recipientId: req.user!.sub,
        isActive: true,
      }),
      endpoint
        ? PushSubscriptionModel.exists({
            endpoint,
            recipientType,
            recipientId: req.user!.sub,
            isActive: true,
          })
        : Promise.resolve(null),
    ]);

    res.json({
      success: true,
      data: {
        serverConfigured: isWebPushConfigured,
        activeOnDevice: Boolean(matchingSub),
        activeDevicesCount,
      },
    });
  }),
);

notificationsRouter.post(
  '/push/test',
  asyncHandler(async (req, res) => {
    const recipientType = req.user!.role === ROLES.SUPER_ADMIN ? 'ADMIN' : 'CUSTOMER';
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : undefined;
    const result = await NotificationService.sendTestPush(recipientType, req.user!.sub, endpoint);
    res.json({ success: true, data: result });
  }),
);

notificationsRouter.post(
  '/push/unsubscribe',
  asyncHandler(async (req, res) => {
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : '';
    if (endpoint) {
      const recipientType = req.user!.role === ROLES.SUPER_ADMIN ? 'ADMIN' : 'CUSTOMER';
      await PushSubscriptionModel.deleteOne({
        endpoint,
        recipientType,
        recipientId: req.user!.sub,
      });
    }
    res.json({ success: true, message: 'Push notifications disabled on this device' });
  }),
);
