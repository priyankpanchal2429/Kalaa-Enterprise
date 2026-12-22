import mongoose, { Schema, type Types } from 'mongoose';
import {
  DEFAULT_REMINDER_TEMPLATES,
  NOTIFICATION_CATEGORY,
  PRODUCT_UNITS,
  type NotificationCategory,
} from '@kalaa/shared';

export interface INotification {
  _id: Types.ObjectId;
  recipientType: 'ADMIN' | 'CUSTOMER';
  recipientId: Types.ObjectId;
  category: NotificationCategory;
  channel: 'IN_APP' | 'PUSH' | 'WHATSAPP';
  title: string;
  body: string;
  data: Record<string, string>;
  isRead: boolean;
  readAt?: Date;
  sentBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    recipientType: { type: String, enum: ['ADMIN', 'CUSTOMER'], required: true, index: true },
    recipientId: { type: Schema.Types.ObjectId, required: true, index: true },
    category: { type: String, enum: Object.values(NOTIFICATION_CATEGORY), required: true },
    channel: { type: String, enum: ['IN_APP', 'PUSH', 'WHATSAPP'], default: 'IN_APP' },
    title: { type: String, required: true },
    body: { type: String, required: true },
    data: { type: Schema.Types.Mixed, default: {} },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
    sentBy: { type: Schema.Types.ObjectId, ref: 'Admin' },
  },
  { timestamps: true },
);

notificationSchema.index({ recipientType: 1, recipientId: 1, createdAt: -1 });
notificationSchema.index({ recipientType: 1, recipientId: 1, isRead: 1 });
notificationSchema.index({ recipientType: 1, category: 1, createdAt: -1 });

export const NotificationModel = mongoose.model<INotification>(
  'Notification',
  notificationSchema,
  'notifications',
);

export interface IPushSubscription {
  _id: Types.ObjectId;
  recipientType: 'ADMIN' | 'CUSTOMER';
  recipientId: Types.ObjectId;
  endpoint: string;
  keys: { p256dh: string; auth: string };
  userAgent?: string;
  deviceLabel?: string;
  isActive: boolean;
  lastSuccessAt?: Date;
  failureCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const pushSubSchema = new Schema<IPushSubscription>(
  {
    recipientType: { type: String, enum: ['ADMIN', 'CUSTOMER'], required: true, index: true },
    recipientId: { type: Schema.Types.ObjectId, required: true, index: true },
    endpoint: { type: String, required: true, unique: true },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
    userAgent: { type: String },
    deviceLabel: { type: String },
    isActive: { type: Boolean, default: true, index: true },
    lastSuccessAt: { type: Date },
    failureCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

pushSubSchema.index({ recipientType: 1, recipientId: 1, isActive: 1 });

export const PushSubscriptionModel = mongoose.model<IPushSubscription>(
  'PushSubscription',
  pushSubSchema,
  'pushSubscriptions',
);

export interface IActivityLog {
  _id: Types.ObjectId;
  actorType: 'ADMIN' | 'CUSTOMER' | 'SYSTEM';
  actorId?: Types.ObjectId;
  action: string;
  targetModel?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
  createdAt: Date;
}

const activityLogSchema = new Schema<IActivityLog>(
  {
    actorType: { type: String, enum: ['ADMIN', 'CUSTOMER', 'SYSTEM'], required: true },
    actorId: { type: Schema.Types.ObjectId },
    action: { type: String, required: true, index: true },
    targetModel: { type: String },
    targetId: { type: String },
    metadata: { type: Schema.Types.Mixed },
    ip: { type: String },
    userAgent: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

activityLogSchema.index({ createdAt: -1 });

export const ActivityLogModel = mongoose.model<IActivityLog>(
  'ActivityLog',
  activityLogSchema,
  'activityLogs',
);

export interface IAppSettings {
  _id: Types.ObjectId;
  key: 'GLOBAL';
  companyName: string;
  logoUrl: string;
  logoPublicId: string;
  address: string;
  mobile: string;
  whatsappNumber: string;
  gstNumber: string;
  defaultGstRateBps: number;
  currency: 'INR';
  orderPrefix: string;
  invoicePrefix: string;
  units: string[];
  allowSelfRegistration: boolean;
  notificationPrefs: {
    registration: boolean;
    order: boolean;
    delivery: boolean;
    invoice: boolean;
    payment: boolean;
    reminder: boolean;
  };
  reminderTemplates: typeof DEFAULT_REMINDER_TEMPLATES;
  createdAt: Date;
  updatedAt: Date;
}

const appSettingsSchema = new Schema<IAppSettings>(
  {
    key: { type: String, enum: ['GLOBAL'], default: 'GLOBAL', unique: true },
    companyName: { type: String, default: 'KALAA ENTERPRISE' },
    logoUrl: { type: String, default: '' },
    logoPublicId: { type: String, default: '' },
    address: { type: String, default: '' },
    mobile: { type: String, default: '' },
    whatsappNumber: { type: String, default: '' },
    gstNumber: { type: String, default: '' },
    defaultGstRateBps: { type: Number, default: 0 },
    currency: { type: String, default: 'INR' },
    orderPrefix: { type: String, default: 'KE' },
    invoicePrefix: { type: String, default: 'INV' },
    units: { type: [String], default: [...PRODUCT_UNITS] },
    allowSelfRegistration: { type: Boolean, default: true },
    notificationPrefs: {
      registration: { type: Boolean, default: true },
      order: { type: Boolean, default: true },
      delivery: { type: Boolean, default: true },
      invoice: { type: Boolean, default: true },
      payment: { type: Boolean, default: true },
      reminder: { type: Boolean, default: true },
    },
    reminderTemplates: { type: Schema.Types.Mixed, default: DEFAULT_REMINDER_TEMPLATES },
  },
  { timestamps: true },
);

export const AppSettingsModel = mongoose.model<IAppSettings>(
  'AppSettings',
  appSettingsSchema,
  'appSettings',
);
