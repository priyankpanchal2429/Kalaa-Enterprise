import { Types } from 'mongoose';
import type { NotificationCategory } from '@kalaa/shared';
import {
  AdminModel,
  NotificationModel,
  PushSubscriptionModel,
} from '../database/index.js';
import { isWebPushConfigured, webpush } from '../config/webpush.js';
import { logger } from '../database/connection.js';
import { sseHub } from '../realtime/sseHub.js';
import { SettingsService } from './settings.service.js';

interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  data?: Record<string, string>;
}

export class NotificationService {
  private static async sendWebPushToRecipient(
    recipientType: 'ADMIN' | 'CUSTOMER',
    recipientId: Types.ObjectId,
    payload: PushPayload,
  ): Promise<void> {
    if (!isWebPushConfigured) return;

    const subs = await PushSubscriptionModel.find({
      recipientType,
      recipientId,
      isActive: true,
    });

    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
            },
            JSON.stringify({
              title: payload.title,
              body: payload.body,
              url: payload.url ?? '/',
              tag: payload.tag ?? 'kalaa-enterprise',
              data: payload.data ?? {},
            }),
            { TTL: 60 * 60 * 24 },
          );
          await PushSubscriptionModel.updateOne(
            { _id: sub._id },
            { $set: { lastSuccessAt: new Date(), failureCount: 0 } },
          );
        } catch (err) {
          const status = (err as { statusCode?: number })?.statusCode;
          if (status === 404 || status === 410) {
            await PushSubscriptionModel.deleteOne({ _id: sub._id });
            logger.info({ endpoint: sub.endpoint }, 'Removed expired push subscription');
          } else {
            logger.error({ err, status, endpoint: sub.endpoint }, 'Web Push delivery failed');
            const updated = await PushSubscriptionModel.findOneAndUpdate(
              { _id: sub._id },
              { $inc: { failureCount: 1 } },
              { new: true },
            );
            if (updated && updated.failureCount >= 5) {
              await PushSubscriptionModel.updateOne({ _id: sub._id }, { $set: { isActive: false } });
            }
          }
        }
      }),
    );
  }

  private static async isCategoryEnabled(category: NotificationCategory): Promise<boolean> {
    if (category === 'SYSTEM') return true;
    const settings = await SettingsService.getGlobal();
    const map: Record<Exclude<NotificationCategory, 'SYSTEM'>, boolean> = {
      REGISTRATION: settings.notificationPrefs.registration,
      ORDER: settings.notificationPrefs.order,
      DELIVERY: settings.notificationPrefs.delivery,
      INVOICE: settings.notificationPrefs.invoice,
      PAYMENT: settings.notificationPrefs.payment,
      REMINDER: settings.notificationPrefs.reminder,
    };
    return map[category];
  }

  /** Notify all active admins via DB history + immediate SSE + non-blocking Web Push. */
  static async notifyAdmins(params: {
    category: NotificationCategory;
    title: string;
    body: string;
    url?: string;
    data?: Record<string, string>;
    sseEvent?: string;
    ssePayload?: unknown;
  }): Promise<void> {
    try {
      const enabled = await this.isCategoryEnabled(params.category);
      const admins = await AdminModel.find({ isActive: true }).select('_id');
      if (admins.length === 0) return;

      const createdIds: string[] = [];
      await Promise.all(
        admins.map(async (admin, idx) => {
          const doc = await NotificationModel.create({
            recipientType: 'ADMIN',
            recipientId: admin._id,
            category: params.category,
            channel: 'IN_APP',
            title: params.title,
            body: params.body,
            data: { ...(params.data ?? {}), url: params.url ?? '/admin' },
          });
          if (idx === 0) createdIds.push(doc._id.toString());
          if (enabled) {
            void this.sendWebPushToRecipient('ADMIN', admin._id, {
              title: params.title,
              body: params.body,
              url: params.url ?? '/admin',
              tag: doc._id.toString(),
              data: { notificationId: doc._id.toString(), ...(params.data ?? {}) },
            }).catch((err) => logger.error({ err }, 'Admin push dispatch failed'));
          }
        }),
      );

      sseHub.emitToAdmins(params.sseEvent ?? 'notification', {
        notificationId: createdIds[0],
        title: params.title,
        body: params.body,
        category: params.category,
        data: { ...(params.data ?? {}), url: params.url ?? '/admin' },
        ...(params.ssePayload && typeof params.ssePayload === 'object'
          ? (params.ssePayload as Record<string, unknown>)
          : {}),
      });
    } catch (err) {
      logger.error({ err, category: params.category }, 'Failed to dispatch admin notification');
    }
  }

  /** Notify a single customer via DB history + immediate SSE + non-blocking Web Push. */
  static async notifyCustomer(params: {
    customerId: string | Types.ObjectId;
    category: NotificationCategory;
    title: string;
    body: string;
    url?: string;
    data?: Record<string, string>;
    channel?: 'IN_APP' | 'PUSH' | 'WHATSAPP';
    sentBy?: string;
    sseEvent?: string;
    ssePayload?: unknown;
  }): Promise<void> {
    try {
      const customerObjId = new Types.ObjectId(params.customerId);
      const enabled = await this.isCategoryEnabled(params.category);

      const doc = await NotificationModel.create({
        recipientType: 'CUSTOMER',
        recipientId: customerObjId,
        category: params.category,
        channel: params.channel ?? 'IN_APP',
        title: params.title,
        body: params.body,
        data: { ...(params.data ?? {}), url: params.url ?? '/customer' },
        sentBy: params.sentBy ? new Types.ObjectId(params.sentBy) : undefined,
      });

      sseHub.emitToCustomer(customerObjId.toString(), params.sseEvent ?? 'notification', {
        notificationId: doc._id.toString(),
        title: params.title,
        body: params.body,
        category: params.category,
        data: { ...(params.data ?? {}), url: params.url ?? '/customer' },
        ...(params.ssePayload && typeof params.ssePayload === 'object'
          ? (params.ssePayload as Record<string, unknown>)
          : {}),
      });

      if (enabled && params.channel !== 'WHATSAPP') {
        void this.sendWebPushToRecipient('CUSTOMER', customerObjId, {
          title: params.title,
          body: params.body,
          url: params.url ?? '/customer',
          tag: doc._id.toString(),
          data: { notificationId: doc._id.toString(), ...(params.data ?? {}) },
        }).catch((err) => logger.error({ err }, 'Customer push dispatch failed'));
      }
    } catch (err) {
      logger.error({ err, category: params.category }, 'Failed to dispatch customer notification');
    }
  }

  /** Send an immediate test Web Push to verify real end-to-end delivery. */
  static async sendTestPush(
    recipientType: 'ADMIN' | 'CUSTOMER',
    recipientId: string,
    endpoint?: string,
  ): Promise<{ sent: number; failed: number; reason?: string }> {
    if (!isWebPushConfigured) {
      return {
        sent: 0,
        failed: 0,
        reason: 'VAPID keys are not configured on the server yet.',
      };
    }

    const query: Record<string, unknown> = {
      recipientType,
      recipientId: new Types.ObjectId(recipientId),
      isActive: true,
    };
    if (endpoint) query.endpoint = endpoint;

    const subs = await PushSubscriptionModel.find(query);
    if (subs.length === 0) {
      return {
        sent: 0,
        failed: 0,
        reason: 'No active push subscription found for this device.',
      };
    }

    let sent = 0;
    let failed = 0;
    let lastErrorReason: string | undefined;

    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
            },
            JSON.stringify({
              title: 'Kalaa Enterprise',
              body: 'Push alerts are active and working on this device.',
              url: recipientType === 'ADMIN' ? '/admin' : '/customer',
              tag: `kalaa-test-${Date.now()}`,
            }),
            { TTL: 300 },
          );
          sent += 1;
          await PushSubscriptionModel.updateOne(
            { _id: sub._id },
            { $set: { lastSuccessAt: new Date(), failureCount: 0 } },
          );
        } catch (err) {
          failed += 1;
          const status = (err as { statusCode?: number; body?: string; message?: string })?.statusCode;
          logger.error({ err, status, endpoint: sub.endpoint }, 'Test push failed');
          if (status === 404 || status === 410) {
            await PushSubscriptionModel.deleteOne({ _id: sub._id });
            lastErrorReason = 'Push subscription expired — please turn alerts Off and On again.';
          } else {
            await PushSubscriptionModel.updateOne({ _id: sub._id }, { $inc: { failureCount: 1 } });
            lastErrorReason =
              status === 401 || status === 403
                ? 'VAPID key mismatch on server — re-subscribe on this device.'
                : (err as Error)?.message || `Push service error (${status ?? 'unknown'})`;
          }
        }
      }),
    );

    return { sent, failed, ...(sent === 0 && lastErrorReason ? { reason: lastErrorReason } : {}) };
  }
}
