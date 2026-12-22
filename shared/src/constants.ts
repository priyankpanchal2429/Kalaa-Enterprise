export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  CUSTOMER: 'CUSTOMER',
} as const;
export type Role = (typeof ROLES)[keyof typeof ROLES];

export const CUSTOMER_STATUS = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  SUSPENDED: 'SUSPENDED',
} as const;
export type CustomerStatus = (typeof CUSTOMER_STATUS)[keyof typeof CUSTOMER_STATUS];

export const ORDER_STATUS = {
  NEW_ORDER: 'NEW_ORDER',
  CONFIRMED: 'CONFIRMED',
  PROCESSING: 'PROCESSING',
  READY_FOR_DISPATCH: 'READY_FOR_DISPATCH',
  DISPATCHED: 'DISPATCHED',
  PARTIALLY_DELIVERED: 'PARTIALLY_DELIVERED',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
} as const;
export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  NEW_ORDER: 'New Order',
  CONFIRMED: 'Confirmed',
  PROCESSING: 'Processing',
  READY_FOR_DISPATCH: 'Processing',
  DISPATCHED: 'Dispatched',
  PARTIALLY_DELIVERED: 'Partially Delivered',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

/** Ordered 5-step active pipeline for progress indicators and customer tracking. */
export const ACTIVE_ORDER_PIPELINE = [
  ORDER_STATUS.NEW_ORDER,
  ORDER_STATUS.CONFIRMED,
  ORDER_STATUS.PROCESSING,
  ORDER_STATUS.DISPATCHED,
  ORDER_STATUS.DELIVERED,
] as const;

/** Simplified filter options shown across Admin & Customer Orders toolbars. */
export const ORDER_FILTER_STATUSES: readonly OrderStatus[] = [
  ORDER_STATUS.NEW_ORDER,
  ORDER_STATUS.CONFIRMED,
  ORDER_STATUS.PROCESSING,
  ORDER_STATUS.DISPATCHED,
  ORDER_STATUS.PARTIALLY_DELIVERED,
  ORDER_STATUS.DELIVERED,
  ORDER_STATUS.CANCELLED,
];

/** Valid forward/admin transitions for the simplified order state machine. */
export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  NEW_ORDER: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'DISPATCHED', 'CANCELLED'],
  PROCESSING: ['DISPATCHED', 'DELIVERED', 'CANCELLED'],
  READY_FOR_DISPATCH: ['DISPATCHED', 'DELIVERED', 'CANCELLED'],
  DISPATCHED: ['DELIVERED'],
  PARTIALLY_DELIVERED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

export const PAYMENT_STATUS = {
  UNPAID: 'UNPAID',
  PARTIALLY_PAID: 'PARTIALLY_PAID',
  PAID: 'PAID',
} as const;
export type PaymentStatus = (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  UNPAID: 'Unpaid',
  PARTIALLY_PAID: 'Partially Paid',
  PAID: 'Paid',
};

export const PAYMENT_METHOD = {
  CASH: 'CASH',
  BANK_TRANSFER: 'BANK_TRANSFER',
  UPI: 'UPI',
  CHEQUE: 'CHEQUE',
  OTHER: 'OTHER',
} as const;
export type PaymentMethod = (typeof PAYMENT_METHOD)[keyof typeof PAYMENT_METHOD];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank Transfer',
  UPI: 'UPI',
  CHEQUE: 'Cheque',
  OTHER: 'Other',
};

export const PAYMENT_TYPE = {
  PAYMENT: 'PAYMENT',
  REVERSAL: 'REVERSAL',
  ADJUSTMENT: 'ADJUSTMENT',
} as const;
export type PaymentType = (typeof PAYMENT_TYPE)[keyof typeof PAYMENT_TYPE];

export const INVOICE_STATUS = {
  ISSUED: 'ISSUED',
  PARTIALLY_PAID: 'PARTIALLY_PAID',
  PAID: 'PAID',
  ADJUSTED: 'ADJUSTED',
} as const;
export type InvoiceStatus = (typeof INVOICE_STATUS)[keyof typeof INVOICE_STATUS];

export const LEDGER_ENTRY_TYPE = {
  INVOICE_DEBIT: 'INVOICE_DEBIT',
  PAYMENT_CREDIT: 'PAYMENT_CREDIT',
  ADJUSTMENT_DEBIT: 'ADJUSTMENT_DEBIT',
  ADJUSTMENT_CREDIT: 'ADJUSTMENT_CREDIT',
  REVERSAL_DEBIT: 'REVERSAL_DEBIT',
} as const;
export type LedgerEntryType = (typeof LEDGER_ENTRY_TYPE)[keyof typeof LEDGER_ENTRY_TYPE];

export const PRODUCT_UNITS = [
  'Pieces',
  'Boxes',
  'Rolls',
  'Bags',
  'Kilograms',
  'Litres',
  'Cartons',
  'Bundles',
] as const;
export type ProductUnit = (typeof PRODUCT_UNITS)[number];

export const NOTIFICATION_CATEGORY = {
  REGISTRATION: 'REGISTRATION',
  ORDER: 'ORDER',
  DELIVERY: 'DELIVERY',
  INVOICE: 'INVOICE',
  PAYMENT: 'PAYMENT',
  REMINDER: 'REMINDER',
  SYSTEM: 'SYSTEM',
} as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORY)[keyof typeof NOTIFICATION_CATEGORY];

export const REMINDER_TEMPLATE_KEYS = {
  FRIENDLY: 'FRIENDLY',
  DUE: 'DUE',
  OVERDUE: 'OVERDUE',
  CUSTOM: 'CUSTOM',
} as const;
export type ReminderTemplateKey =
  (typeof REMINDER_TEMPLATE_KEYS)[keyof typeof REMINDER_TEMPLATE_KEYS];

export const DEFAULT_REMINDER_TEMPLATES: Record<
  Exclude<ReminderTemplateKey, 'CUSTOM'>,
  { label: string; body: string }
> = {
  FRIENDLY: {
    label: 'Friendly Reminder',
    body: 'Dear {{customerName}},\n\nThis is a friendly reminder regarding your pending payment of {{outstandingAmount}} with Kalaa Enterprise.\n\nWe kindly request you to clear the outstanding amount at your convenience.\n\nThank you for your continued business.',
  },
  DUE: {
    label: 'Payment Due Reminder',
    body: 'Dear {{customerName}},\n\nYour balance of {{outstandingAmount}} with Kalaa Enterprise is due for settlement.\n\nPlease arrange payment at the earliest and share the reference number once paid.\n\nThank you,\nKalaa Enterprise',
  },
  OVERDUE: {
    label: 'Overdue Payment Reminder',
    body: 'Dear {{customerName}},\n\nYour payment of {{outstandingAmount}} with Kalaa Enterprise is currently overdue.\n\nWe kindly request you to prioritize clearing this balance to ensure uninterrupted supply.\n\nRegards,\nKalaa Enterprise',
  },
};

export const INITIAL_CATALOG_SEED: Array<{
  category: string;
  name: string;
  sku: string;
  unit: ProductUnit;
  variants?: Array<{ label: string; sku: string; size?: string }>;
}> = [
  { category: 'Twines & Ropes', name: 'Jute Sutli', sku: 'KE-JS-001', unit: 'Kilograms' },
  { category: 'Twines & Ropes', name: 'Katha Dori', sku: 'KE-KD-001', unit: 'Bundles' },
  {
    category: 'Solvent Cement',
    name: 'Solvent Cement',
    sku: 'KE-SC-001',
    unit: 'Boxes',
    variants: [
      { label: 'CPVC', sku: 'KE-SC-CPVC' },
      { label: 'UPVC', sku: 'KE-SC-UPVC' },
      { label: 'PVC', sku: 'KE-SC-PVC' },
    ],
  },
  { category: 'Construction Chemicals', name: 'Wall Putty', sku: 'KE-WP-001', unit: 'Bags' },
  { category: 'Construction Chemicals', name: 'Tiles Adhesive', sku: 'KE-TA-001', unit: 'Bags' },
  { category: 'Construction Chemicals', name: 'AAC Block Adhesive', sku: 'KE-AAC-001', unit: 'Bags' },
  { category: 'Construction Chemicals', name: 'Decorative White Cement', sku: 'KE-DWC-001', unit: 'Bags' },
  {
    category: 'Tapes',
    name: 'Cello Tape',
    sku: 'KE-CT-001',
    unit: 'Rolls',
    variants: [
      { label: 'Grey Cello Tape', sku: 'KE-CT-GREY' },
      { label: 'Clear Cello Tape', sku: 'KE-CT-CLEAR' },
    ],
  },
  { category: 'Tapes', name: 'PVC Electrical Insulation Tape', sku: 'KE-PET-001', unit: 'Rolls' },
  {
    category: 'Tapes',
    name: 'Rubber Insulation Tape',
    sku: 'KE-RIT-001',
    unit: 'Rolls',
    variants: [{ label: 'Patch Roll Tape', sku: 'KE-RIT-PATCH' }],
  },
  { category: 'Plumbing', name: 'PVC Taps', sku: 'KE-PT-001', unit: 'Pieces' },
];
