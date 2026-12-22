import mongoose, { Schema, type Types } from 'mongoose';
import {
  INVOICE_STATUS,
  LEDGER_ENTRY_TYPE,
  PAYMENT_METHOD,
  PAYMENT_TYPE,
  type InvoiceStatus,
  type LedgerEntryType,
  type PaymentMethod,
  type PaymentType,
} from '@kalaa/shared';

export interface IInvoice {
  _id: Types.ObjectId;
  invoiceNumber: string;
  orderId: Types.ObjectId;
  customerId: Types.ObjectId;
  sellerSnapshot: {
    companyName: string;
    address: string;
    mobile: string;
    gstNumber: string;
  };
  buyerSnapshot: {
    customerCode: string;
    name: string;
    companyName: string;
    mobile: string;
    address: string;
    gstNumber: string;
  };
  lines: Array<{
    name: string;
    sku: string;
    variantLabel?: string;
    unit: string;
    quantity: number;
    unitPricePaise: number;
    lineTotalPaise: number;
  }>;
  subtotalPaise: number;
  gstRateBps: number;
  gstPaise: number;
  grandTotalPaise: number;
  amountPaidPaise: number;
  outstandingPaise: number;
  status: InvoiceStatus;
  notes: string;
  issuedAt: Date;
  issuedBy: Types.ObjectId;
  isImmutable: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const invoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: { type: String, required: true, unique: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    sellerSnapshot: {
      companyName: { type: String, required: true },
      address: { type: String, default: '' },
      mobile: { type: String, default: '' },
      gstNumber: { type: String, default: '' },
    },
    buyerSnapshot: {
      customerCode: { type: String, required: true },
      name: { type: String, required: true },
      companyName: { type: String, required: true },
      mobile: { type: String, required: true },
      address: { type: String, default: '' },
      gstNumber: { type: String, default: '' },
    },
    lines: [
      {
        name: { type: String, required: true },
        sku: { type: String, required: true },
        variantLabel: { type: String },
        unit: { type: String, required: true },
        quantity: { type: Number, required: true },
        unitPricePaise: { type: Number, required: true },
        lineTotalPaise: { type: Number, required: true },
      },
    ],
    subtotalPaise: { type: Number, required: true, min: 0 },
    gstRateBps: { type: Number, default: 0, min: 0 },
    gstPaise: { type: Number, default: 0, min: 0 },
    grandTotalPaise: { type: Number, required: true, min: 0 },
    amountPaidPaise: { type: Number, default: 0, min: 0 },
    outstandingPaise: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: Object.values(INVOICE_STATUS),
      default: INVOICE_STATUS.ISSUED,
      index: true,
    },
    notes: { type: String, default: '' },
    issuedAt: { type: Date, required: true, index: true },
    issuedBy: { type: Schema.Types.ObjectId, ref: 'Admin', required: true },
    isImmutable: { type: Boolean, default: true },
  },
  { timestamps: true },
);

invoiceSchema.index({ customerId: 1, issuedAt: -1 });

export const InvoiceModel = mongoose.model<IInvoice>('Invoice', invoiceSchema, 'invoices');

export interface IPayment {
  _id: Types.ObjectId;
  paymentNumber: string;
  customerId: Types.ObjectId;
  invoiceId?: Types.ObjectId;
  orderId?: Types.ObjectId;
  amountPaise: number;
  type: PaymentType;
  reversalOfPaymentId?: Types.ObjectId;
  isReversed: boolean;
  method: PaymentMethod;
  reference: string;
  paymentDate: Date;
  notes: string;
  idempotencyKey?: string;
  recordedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    paymentNumber: { type: String, required: true, unique: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', index: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', index: true },
    amountPaise: { type: Number, required: true, min: 1 },
    type: {
      type: String,
      enum: Object.values(PAYMENT_TYPE),
      default: PAYMENT_TYPE.PAYMENT,
      index: true,
    },
    reversalOfPaymentId: { type: Schema.Types.ObjectId, ref: 'Payment' },
    isReversed: { type: Boolean, default: false },
    method: { type: String, enum: Object.values(PAYMENT_METHOD), required: true },
    reference: { type: String, default: '', trim: true },
    paymentDate: { type: Date, required: true, index: true },
    notes: { type: String, default: '' },
    idempotencyKey: { type: String, unique: true, sparse: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'Admin', required: true },
  },
  { timestamps: true },
);

paymentSchema.index({ customerId: 1, paymentDate: -1, createdAt: -1 });

export const PaymentModel = mongoose.model<IPayment>('Payment', paymentSchema, 'payments');

/**
 * Append-only, immutable financial ledger.
 * Every debit (invoice/adjustment) and credit (payment/adjustment) creates a new row.
 */
export interface ICustomerLedger {
  _id: Types.ObjectId;
  customerId: Types.ObjectId;
  entryType: LedgerEntryType;
  refModel: 'Invoice' | 'Payment' | 'ManualAdjustment';
  refId?: Types.ObjectId;
  refNumber: string;
  debitPaise: number;
  creditPaise: number;
  runningBalancePaise: number;
  description: string;
  entryDate: Date;
  recordedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const customerLedgerSchema = new Schema<ICustomerLedger>(
  {
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    entryType: { type: String, enum: Object.values(LEDGER_ENTRY_TYPE), required: true },
    refModel: {
      type: String,
      enum: ['Invoice', 'Payment', 'ManualAdjustment'],
      required: true,
    },
    refId: { type: Schema.Types.ObjectId },
    refNumber: { type: String, required: true },
    debitPaise: { type: Number, default: 0, min: 0 },
    creditPaise: { type: Number, default: 0, min: 0 },
    runningBalancePaise: { type: Number, required: true },
    description: { type: String, required: true },
    entryDate: { type: Date, required: true, index: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'Admin', required: true },
  },
  { timestamps: true },
);

customerLedgerSchema.index({ customerId: 1, entryDate: -1, createdAt: -1 });

export const CustomerLedgerModel = mongoose.model<ICustomerLedger>(
  'CustomerLedger',
  customerLedgerSchema,
  'customerLedger',
);
