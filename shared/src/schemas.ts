import { z } from 'zod';
import {
  CUSTOMER_STATUS,
  ORDER_STATUS,
  PAYMENT_METHOD,
  PRODUCT_UNITS,
  REMINDER_TEMPLATE_KEYS,
} from './constants.js';

export const mobileSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ''))
  .refine((v) => /^(\+91)?[6-9]\d{9}$/.test(v), {
    message: 'Enter a valid 10-digit Indian mobile number',
  })
  .transform((v) => (v.startsWith('+91') ? v.slice(3) : v));

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long')
  .regex(/[A-Za-z]/, 'Password must include at least one letter')
  .regex(/\d/, 'Password must include at least one number');

export const paisePositiveSchema = z
  .number()
  .int('Amount must be an integer in paise')
  .positive('Amount must be greater than zero')
  .max(10_000_000_000, 'Amount exceeds safe limit');

export const paiseNonNegativeSchema = z
  .number()
  .int('Amount must be an integer in paise')
  .nonnegative('Amount cannot be negative')
  .max(10_000_000_000, 'Amount exceeds safe limit');

export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-f\d]{24}$/i, 'Invalid identifier');

/* ─── Auth ─────────────────────────────────────────────────────────────────── */

export const customerRegisterSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  companyName: z.string().trim().min(2, 'Company/Shop name is required').max(160),
  mobile: mobileSchema,
  password: passwordSchema,
});

export const customerLoginSchema = z.object({
  mobile: mobileSchema,
  password: z.string().min(1, 'Password is required'),
});

export const adminLoginSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Username must be at least 3 characters')
    .max(40, 'Username is too long')
    .regex(/^[a-z0-9._-]+$/, 'Username may only contain letters, numbers, dots, underscores, or hyphens'),
  password: z.string().min(1, 'Password is required'),
  totpCode: z.string().trim().regex(/^\d{6}$/, 'Enter 6-digit code').optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordSchema,
});

export const adminResetCustomerPasswordSchema = z.object({
  newPassword: passwordSchema,
});

/* ─── Customers ────────────────────────────────────────────────────────────── */

export const adminCreateCustomerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  companyName: z.string().trim().min(2).max(160),
  mobile: mobileSchema,
  password: passwordSchema,
  address: z.string().trim().max(400).optional(),
  gstNumber: z.string().trim().max(20).optional(),
  autoApprove: z.boolean().optional().default(true),
});

export const adminUpdateCustomerSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  companyName: z.string().trim().min(2).max(160).optional(),
  mobile: mobileSchema.optional(),
  address: z.string().trim().max(400).optional(),
  gstNumber: z.string().trim().max(20).optional(),
  status: z
    .enum([
      CUSTOMER_STATUS.PENDING,
      CUSTOMER_STATUS.APPROVED,
      CUSTOMER_STATUS.REJECTED,
      CUSTOMER_STATUS.SUSPENDED,
    ])
    .optional(),
  isActive: z.boolean().optional(),
});

/* ─── Categories & Products ────────────────────────────────────────────────── */

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(400).optional(),
  sortOrder: z.number().int().min(0).max(9999).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export const productVariantSchema = z.object({
  _id: z.string().optional(),
  label: z.string().trim().min(1).max(80),
  sku: z.string().trim().min(1).max(60),
  size: z.string().trim().max(60).optional(),
  sellingPricePaise: paiseNonNegativeSchema,
  wholesalePricePaise: paiseNonNegativeSchema,
  stockQty: z.number().min(0).max(10_000_000),
  minOrderQty: z.number().min(1).max(100_000).default(1),
  isActive: z.boolean().default(true),
});

export const createProductSchema = z.object({
  name: z.string().trim().min(2).max(160),
  categoryId: objectIdSchema,
  description: z.string().trim().max(2000).optional().default(''),
  brand: z.string().trim().max(100).optional().default(''),
  size: z.string().trim().max(80).optional().default(''),
  sku: z.string().trim().min(2).max(60),
  sellingPricePaise: paiseNonNegativeSchema,
  wholesalePricePaise: paiseNonNegativeSchema,
  unit: z.enum(PRODUCT_UNITS),
  stockQty: z.number().min(0).max(10_000_000).default(0),
  minOrderQty: z.number().min(1).max(100_000).default(1),
  isAvailable: z.boolean().default(true),
  isActive: z.boolean().default(true),
  variants: z.array(productVariantSchema).optional().default([]),
});

export const updateProductSchema = createProductSchema.partial();

/* ─── Orders & Deliveries ──────────────────────────────────────────────────── */

export const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: objectIdSchema,
        variantId: z.string().trim().optional(),
        quantity: z.number().positive().max(1_000_000),
      }),
    )
    .min(1, 'Cart cannot be empty')
    .max(200),
  customerNotes: z.string().trim().max(1000).optional().default(''),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    ORDER_STATUS.NEW_ORDER,
    ORDER_STATUS.CONFIRMED,
    ORDER_STATUS.PROCESSING,
    ORDER_STATUS.READY_FOR_DISPATCH,
    ORDER_STATUS.DISPATCHED,
    ORDER_STATUS.PARTIALLY_DELIVERED,
    ORDER_STATUS.DELIVERED,
    ORDER_STATUS.CANCELLED,
  ]),
  internalNotes: z.string().trim().max(1000).optional(),
  cancelReason: z.string().trim().max(500).optional(),
});

export const cancelOrderSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export const adminUpdateOrderItemsSchema = z.object({
  items: z
    .array(
      z.object({
        orderItemId: objectIdSchema,
        orderedQty: z.number().positive().max(1_000_000),
        unitPricePaise: paiseNonNegativeSchema,
      }),
    )
    .min(1),
  internalNotes: z.string().trim().max(1000).optional(),
});

export const recordDeliverySchema = z.object({
  deliveryDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  notes: z.string().trim().max(1000).optional().default(''),
  items: z
    .array(
      z.object({
        orderItemId: objectIdSchema,
        dispatchedQty: z.number().min(0).max(1_000_000),
        deliveredQty: z.number().min(0).max(1_000_000),
      }),
    )
    .min(1),
});

/* ─── Invoices & Payments ──────────────────────────────────────────────────── */

export const generateInvoiceSchema = z.object({
  orderId: objectIdSchema,
  gstRateBps: z.number().int().min(0).max(5000).optional(),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const recordPaymentSchema = z.object({
  customerId: objectIdSchema,
  invoiceId: objectIdSchema.optional(),
  orderId: objectIdSchema.optional(),
  amountPaise: paisePositiveSchema,
  method: z.enum([
    PAYMENT_METHOD.CASH,
    PAYMENT_METHOD.BANK_TRANSFER,
    PAYMENT_METHOD.UPI,
    PAYMENT_METHOD.CHEQUE,
    PAYMENT_METHOD.OTHER,
  ]),
  reference: z.string().trim().max(120).optional().default(''),
  paymentDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  notes: z.string().trim().max(1000).optional().default(''),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export const reversePaymentSchema = z.object({
  reason: z.string().trim().min(5, 'Reason is required for audit').max(500),
});

export const ledgerAdjustmentSchema = z.object({
  customerId: objectIdSchema,
  direction: z.enum(['DEBIT', 'CREDIT']),
  amountPaise: paisePositiveSchema,
  description: z.string().trim().min(5).max(500),
  entryDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
});

/* ─── Reminders & Push ─────────────────────────────────────────────────────── */

export const sendReminderSchema = z.object({
  customerId: objectIdSchema,
  templateKey: z.enum([
    REMINDER_TEMPLATE_KEYS.FRIENDLY,
    REMINDER_TEMPLATE_KEYS.DUE,
    REMINDER_TEMPLATE_KEYS.OVERDUE,
    REMINDER_TEMPLATE_KEYS.CUSTOM,
  ]),
  customMessage: z.string().trim().max(1000).optional(),
  sendWhatsAppLog: z.boolean().optional().default(false),
});

export const sendLedgerSchema = z.object({
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  note: z.string().trim().max(500).optional().default(''),
  channel: z.enum(['IN_APP', 'WHATSAPP']).optional().default('IN_APP'),
});

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().url().max(2048),
  keys: z.object({
    p256dh: z.string().min(10).max(512),
    auth: z.string().min(10).max(256),
  }),
  deviceLabel: z.string().trim().max(100).optional(),
});

/* ─── Settings ─────────────────────────────────────────────────────────────── */

export const updateSettingsSchema = z.object({
  companyName: z.string().trim().min(2).max(160).optional(),
  address: z.string().trim().max(500).optional(),
  mobile: z.string().trim().max(20).optional(),
  whatsappNumber: z.string().trim().max(20).optional(),
  gstNumber: z.string().trim().max(20).optional(),
  defaultGstRateBps: z.number().int().min(0).max(5000).optional(),
  invoicePrefix: z.string().trim().min(1).max(12).optional(),
  orderPrefix: z.string().trim().min(1).max(12).optional(),
  allowSelfRegistration: z.boolean().optional(),
  notificationPrefs: z
    .object({
      registration: z.boolean(),
      order: z.boolean(),
      delivery: z.boolean(),
      invoice: z.boolean(),
      payment: z.boolean(),
      reminder: z.boolean(),
    })
    .partial()
    .optional(),
});
