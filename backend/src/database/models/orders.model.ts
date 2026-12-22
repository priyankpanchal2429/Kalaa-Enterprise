import mongoose, { Schema, type Types } from 'mongoose';
import {
  ORDER_STATUS,
  PAYMENT_STATUS,
  PRODUCT_UNITS,
  type OrderStatus,
  type PaymentStatus,
  type ProductUnit,
} from '@kalaa/shared';

export interface IOrder {
  _id: Types.ObjectId;
  orderNumber: string;
  customerId: Types.ObjectId;
  customerSnapshot: {
    customerCode: string;
    name: string;
    companyName: string;
    mobile: string;
  };
  subtotalPaise: number;
  gstPaise: number;
  totalPaise: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  customerNotes: string;
  internalNotes: string;
  idempotencyKey?: string;
  confirmedAt?: Date;
  cancelledAt?: Date;
  cancelReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const orderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    customerSnapshot: {
      customerCode: { type: String, required: true },
      name: { type: String, required: true },
      companyName: { type: String, required: true },
      mobile: { type: String, required: true },
    },
    subtotalPaise: { type: Number, required: true, min: 0 },
    gstPaise: { type: Number, default: 0, min: 0 },
    totalPaise: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: Object.values(ORDER_STATUS),
      default: ORDER_STATUS.NEW_ORDER,
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.UNPAID,
      index: true,
    },
    customerNotes: { type: String, default: '' },
    internalNotes: { type: String, default: '' },
    idempotencyKey: { type: String, unique: true, sparse: true },
    confirmedAt: { type: Date },
    cancelledAt: { type: Date },
    cancelReason: { type: String },
  },
  { timestamps: true },
);

orderSchema.index({ createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ customerId: 1, createdAt: -1 });

export const OrderModel = mongoose.model<IOrder>('Order', orderSchema, 'orders');

export interface IOrderItem {
  _id: Types.ObjectId;
  orderId: Types.ObjectId;
  productId: Types.ObjectId;
  variantId?: Types.ObjectId;
  productSnapshot: {
    name: string;
    sku: string;
    unit: ProductUnit;
    variantLabel?: string;
    imageUrl?: string;
  };
  orderedQty: number;
  dispatchedQty: number;
  deliveredQty: number;
  remainingQty: number;
  unitPricePaise: number;
  lineTotalPaise: number;
  createdAt: Date;
  updatedAt: Date;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    variantId: { type: Schema.Types.ObjectId },
    productSnapshot: {
      name: { type: String, required: true },
      sku: { type: String, required: true },
      unit: { type: String, enum: PRODUCT_UNITS, required: true },
      variantLabel: { type: String },
      imageUrl: { type: String },
    },
    orderedQty: { type: Number, required: true, min: 0.001 },
    dispatchedQty: { type: Number, default: 0, min: 0 },
    deliveredQty: { type: Number, default: 0, min: 0 },
    remainingQty: { type: Number, required: true, min: 0 },
    unitPricePaise: { type: Number, required: true, min: 0 },
    lineTotalPaise: { type: Number, required: true, min: 0 },
  },
  { timestamps: true },
);

export const OrderItemModel = mongoose.model<IOrderItem>('OrderItem', orderItemSchema, 'orderItems');

export interface IDelivery {
  _id: Types.ObjectId;
  orderId: Types.ObjectId;
  customerId: Types.ObjectId;
  deliveryDate: Date;
  items: Array<{
    orderItemId: Types.ObjectId;
    productName: string;
    dispatchedQty: number;
    deliveredQty: number;
  }>;
  notes: string;
  recordedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const deliverySchema = new Schema<IDelivery>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    deliveryDate: { type: Date, required: true, index: true },
    items: [
      {
        orderItemId: { type: Schema.Types.ObjectId, ref: 'OrderItem', required: true },
        productName: { type: String, required: true },
        dispatchedQty: { type: Number, required: true, min: 0 },
        deliveredQty: { type: Number, required: true, min: 0 },
      },
    ],
    notes: { type: String, default: '' },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'Admin', required: true },
  },
  { timestamps: true },
);

deliverySchema.index({ orderId: 1, deliveryDate: -1 });

export const DeliveryModel = mongoose.model<IDelivery>('Delivery', deliverySchema, 'deliveries');
