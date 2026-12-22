import mongoose, { Types } from 'mongoose';
import {
  ORDER_STATUS,
  ORDER_STATUS_TRANSITIONS,
  PAYMENT_STATUS,
  PAYMENT_TYPE,
  calcLineTotalPaise,
  formatINR,
  type OrderStatus,
} from '@kalaa/shared';
import {
  CustomerModel,
  DeliveryModel,
  InvoiceModel,
  OrderItemModel,
  OrderModel,
  PaymentModel,
  ProductModel,
  type IOrder,
} from '../database/index.js';
import { AppError } from '../utils/AppError.js';
import { parseObjectId } from '../utils/validation.js';
import { sseHub } from '../realtime/sseHub.js';
import { nextFormattedCode } from '../database/sequence.js';
import { AuditService } from './audit.service.js';
import { NotificationService } from './notification.service.js';
import { SettingsService } from './settings.service.js';

export class OrderService {
  static async placeOrder(
    customerId: string,
    input: {
      items: Array<{ productId: string; variantId?: string; quantity: number }>;
      customerNotes?: string;
      idempotencyKey?: string;
    },
  ) {
    if (input.idempotencyKey) {
      const existing = await OrderModel.findOne({ idempotencyKey: input.idempotencyKey });
      if (existing) {
        if (existing.customerId.toString() !== customerId) {
          throw AppError.conflict('Idempotency key already used');
        }
        const existingItems = await OrderItemModel.find({ orderId: existing._id });
        return { order: existing, items: existingItems, deduplicated: true };
      }
    }

    const customer = await CustomerModel.findById(customerId);
    if (!customer || !customer.isActive || customer.status !== 'APPROVED') {
      throw AppError.forbidden('Your account is not active for ordering');
    }

    const mergedMap = new Map<string, { productId: string; variantId?: string; quantity: number }>();
    for (const item of input.items) {
      const key = `${item.productId}:${item.variantId ?? ''}`;
      const existing = mergedMap.get(key);
      if (existing) existing.quantity += item.quantity;
      else mergedMap.set(key, { ...item });
    }
    const mergedItems = Array.from(mergedMap.values());

    const settings = await SettingsService.getGlobal();
    const session = await mongoose.startSession();
    let createdOrder: IOrder | undefined;
    let createdItems: unknown[] = [];

    try {
      await session.withTransaction(async () => {
        const orderLines: Array<{
          productId: Types.ObjectId;
          variantId?: Types.ObjectId;
          productSnapshot: {
            name: string;
            sku: string;
            unit: string;
            variantLabel?: string;
            imageUrl?: string;
          };
          orderedQty: number;
          unitPricePaise: number;
          lineTotalPaise: number;
        }> = [];

        let subtotalPaise = 0;

        for (const reqItem of mergedItems) {
          const product = await ProductModel.findOne({
            _id: reqItem.productId,
            isActive: true,
          }).session(session);

          if (!product || !product.isAvailable) {
            throw AppError.badRequest('One or more selected products are currently unavailable');
          }

          let unitPricePaise = product.wholesalePricePaise || product.sellingPricePaise;
          let minOrderQty = product.minOrderQty;
          let sku = product.sku;
          let variantLabel: string | undefined;
          let variantObjId: Types.ObjectId | undefined;

          if (reqItem.variantId) {
            const variant = product.variants.find(
              (v) => v._id.toString() === reqItem.variantId && v.isActive,
            );
            if (!variant) {
              throw AppError.badRequest(`Selected variant for ${product.name} is unavailable`);
            }
            variantObjId = variant._id;
            variantLabel = variant.label;
            sku = variant.sku;
            unitPricePaise = variant.wholesalePricePaise || variant.sellingPricePaise;
            minOrderQty = variant.minOrderQty;
          }

          if (reqItem.quantity < minOrderQty) {
            throw AppError.badRequest(
              `Minimum order quantity for ${product.name}${variantLabel ? ` (${variantLabel})` : ''} is ${minOrderQty} ${product.unit}`,
            );
          }

          const lineTotalPaise = calcLineTotalPaise(unitPricePaise, reqItem.quantity);
          subtotalPaise += lineTotalPaise;

          orderLines.push({
            productId: product._id,
            variantId: variantObjId,
            productSnapshot: {
              name: product.name,
              sku,
              unit: product.unit,
              variantLabel,
              imageUrl: product.images[0]?.url,
            },
            orderedQty: reqItem.quantity,
            unitPricePaise,
            lineTotalPaise,
          });
        }

        const orderNumber = await nextFormattedCode(settings.orderPrefix || 'KE', true, 4, session);
        const totalPaise = subtotalPaise;

        const [order] = await OrderModel.create(
          [
            {
              orderNumber,
              customerId: customer._id,
              customerSnapshot: {
                customerCode: customer.customerCode,
                name: customer.name,
                companyName: customer.companyName,
                mobile: customer.mobile,
              },
              subtotalPaise,
              gstPaise: 0,
              totalPaise,
              status: ORDER_STATUS.NEW_ORDER,
              paymentStatus: PAYMENT_STATUS.UNPAID,
              customerNotes: input.customerNotes ?? '',
              idempotencyKey: input.idempotencyKey,
            },
          ],
          { session },
        );

        if (!order) throw AppError.internal('Failed to create order');

        createdItems = await OrderItemModel.insertMany(
          orderLines.map((line) => ({
            orderId: order._id,
            productId: line.productId,
            variantId: line.variantId,
            productSnapshot: line.productSnapshot,
            orderedQty: line.orderedQty,
            dispatchedQty: 0,
            deliveredQty: 0,
            remainingQty: line.orderedQty,
            unitPricePaise: line.unitPricePaise,
            lineTotalPaise: line.lineTotalPaise,
          })),
          { session },
        );

        createdOrder = order;
      });
    } catch (err) {
      if (input.idempotencyKey && (err as { code?: number })?.code === 11000) {
        const existing = await OrderModel.findOne({ idempotencyKey: input.idempotencyKey });
        if (existing && existing.customerId.toString() === customerId) {
          const existingItems = await OrderItemModel.find({ orderId: existing._id });
          return { order: existing, items: existingItems, deduplicated: true };
        }
      }
      throw err;
    } finally {
      await session.endSession();
    }

    if (!createdOrder) throw AppError.internal('Order creation failed');

    const orderDoc: IOrder = createdOrder;

    await AuditService.log({
      actorType: 'CUSTOMER',
      actorId: customerId,
      action: 'ORDER_PLACED',
      targetModel: 'Order',
      targetId: orderDoc._id.toString(),
      metadata: { orderNumber: orderDoc.orderNumber, totalPaise: orderDoc.totalPaise },
    });

    await NotificationService.notifyAdmins({
      category: 'ORDER',
      title: 'New Order Received!',
      body: `${customer.companyName} placed order ${orderDoc.orderNumber} for ${formatINR(orderDoc.totalPaise)}. Tap to view.`,
      url: `/admin/orders/${orderDoc._id}`,
      data: { orderId: orderDoc._id.toString(), orderNumber: orderDoc.orderNumber },
      sseEvent: 'order:new',
      ssePayload: orderDoc,
    });

    await NotificationService.notifyCustomer({
      customerId,
      category: 'ORDER',
      title: 'Order Placed Successfully',
      body: `Your order ${orderDoc.orderNumber} (${formatINR(orderDoc.totalPaise)}) has been received and awaits confirmation.`,
      url: `/customer/orders/${orderDoc._id}`,
      data: { orderId: orderDoc._id.toString(), orderNumber: orderDoc.orderNumber },
      sseEvent: 'order:updated',
      ssePayload: orderDoc,
    });

    return { order: orderDoc, items: createdItems, deduplicated: false };
  }

  static async updateStatus(
    orderId: string,
    adminId: string,
    input: { status: OrderStatus; internalNotes?: string; cancelReason?: string },
  ) {
    const orderObjId = parseObjectId(orderId, 'order ID');
    const order = await OrderModel.findById(orderObjId);
    if (!order) throw AppError.notFound('Order not found');

    if (order.status === input.status && input.internalNotes === undefined) {
      return order;
    }

    if (order.status !== input.status) {
      const allowed = ORDER_STATUS_TRANSITIONS[order.status] ?? [];
      if (!allowed.includes(input.status)) {
        throw AppError.badRequest(
          `Cannot change order status from ${order.status} to ${input.status}`,
        );
      }
      if (input.status === ORDER_STATUS.CANCELLED) {
        const hasInvoice = await InvoiceModel.exists({ orderId: order._id });
        if (hasInvoice) {
          throw AppError.badRequest('Cannot cancel an order that already has an invoice issued');
        }
      }
    }

    const prevStatus = order.status;
    const isAdvancingToDispatch =
      prevStatus !== input.status && input.status === ORDER_STATUS.DISPATCHED;
    const isAdvancingToDelivered =
      prevStatus !== input.status && input.status === ORDER_STATUS.DELIVERED;

    if (isAdvancingToDispatch || isAdvancingToDelivered) {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          order.status = input.status;
          if (input.internalNotes !== undefined) order.internalNotes = input.internalNotes;
          if (!order.confirmedAt) order.confirmedAt = new Date();

          const items = await OrderItemModel.find({ orderId: order._id }).session(session);
          if (isAdvancingToDispatch) {
            for (const item of items) {
              if (item.dispatchedQty < item.orderedQty) {
                item.dispatchedQty = item.orderedQty;
                await item.save({ session });
              }
            }
          } else if (isAdvancingToDelivered) {
            const deliveryLines: Array<{
              orderItemId: Types.ObjectId;
              productName: string;
              dispatchedQty: number;
              deliveredQty: number;
            }> = [];
            for (const item of items) {
              const dispatchDelta = Math.max(0, item.orderedQty - item.dispatchedQty);
              const deliverDelta = Math.max(0, item.orderedQty - item.deliveredQty);
              if (dispatchDelta > 0 || deliverDelta > 0) {
                deliveryLines.push({
                  orderItemId: item._id,
                  productName: item.productSnapshot.name,
                  dispatchedQty: dispatchDelta,
                  deliveredQty: deliverDelta,
                });
              }
              item.dispatchedQty = Math.max(item.dispatchedQty, item.orderedQty);
              item.deliveredQty = item.orderedQty;
              item.remainingQty = 0;
              await item.save({ session });
            }
            if (deliveryLines.length > 0) {
              await DeliveryModel.create(
                [
                  {
                    orderId: order._id,
                    customerId: order.customerId,
                    deliveryDate: new Date(),
                    items: deliveryLines,
                    notes: 'Marked delivered',
                    recordedBy: new Types.ObjectId(adminId),
                  },
                ],
                { session },
              );
            }
          }

          await order.save({ session });
        });
      } finally {
        await session.endSession();
      }
    } else {
      order.status = input.status;
      if (input.internalNotes !== undefined) order.internalNotes = input.internalNotes;
      if (input.status === ORDER_STATUS.CONFIRMED && !order.confirmedAt) {
        order.confirmedAt = new Date();
      }
      if (input.status === ORDER_STATUS.CANCELLED) {
        order.cancelledAt = new Date();
        order.cancelReason = input.cancelReason ?? '';
      }
      await order.save();
    }

    await AuditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'ORDER_STATUS_UPDATED',
      targetModel: 'Order',
      targetId: order._id.toString(),
      metadata: { orderNumber: order.orderNumber, from: prevStatus, to: input.status },
    });

    if (prevStatus !== input.status) {
      const label = input.status.replace(/_/g, ' ');
      await NotificationService.notifyCustomer({
        customerId: order.customerId,
        category: 'ORDER',
        title: `Order ${label}`,
        body: `Order ${order.orderNumber} is now ${label.toLowerCase()}.`,
        url: `/customer/orders/${order._id}`,
        data: { orderId: order._id.toString(), status: input.status },
        sseEvent: 'order:updated',
        ssePayload: order,
      });
    }

    sseHub.emitToAdmins('order:updated', order);
    return order;
  }

  static async adminUpdateOrderItems(
    orderId: string,
    adminId: string,
    input: {
      items: Array<{ orderItemId: string; orderedQty: number; unitPricePaise: number }>;
      internalNotes?: string;
    },
  ) {
    const orderObjId = parseObjectId(orderId, 'order ID');
    const order = await OrderModel.findById(orderObjId);
    if (!order) throw AppError.notFound('Order not found');
    if (
      order.status === ORDER_STATUS.DELIVERED ||
      order.status === ORDER_STATUS.CANCELLED
    ) {
      throw AppError.badRequest('Cannot edit items of a delivered or cancelled order');
    }
    if (await InvoiceModel.exists({ orderId: order._id })) {
      throw AppError.badRequest('Cannot edit items after an invoice has been issued');
    }

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        for (const edit of input.items) {
          const item = await OrderItemModel.findOne({
            _id: edit.orderItemId,
            orderId: order._id,
          }).session(session);
          if (!item) throw AppError.notFound(`Order item ${edit.orderItemId} not found`);
          if (edit.orderedQty < item.deliveredQty) {
            throw AppError.badRequest(
              `Ordered quantity for ${item.productSnapshot.name} cannot be less than delivered quantity (${item.deliveredQty})`,
            );
          }
          if (edit.orderedQty < item.dispatchedQty) {
            throw AppError.badRequest(
              `Ordered quantity for ${item.productSnapshot.name} cannot be less than dispatched quantity (${item.dispatchedQty})`,
            );
          }
          item.orderedQty = edit.orderedQty;
          item.unitPricePaise = edit.unitPricePaise;
          item.lineTotalPaise = calcLineTotalPaise(edit.unitPricePaise, edit.orderedQty);
          item.remainingQty = Math.max(0, edit.orderedQty - item.deliveredQty);
          await item.save({ session });
        }

        const allItems = await OrderItemModel.find({ orderId: order._id }).session(session);
        const subtotalPaise = allItems.reduce((sum, i) => sum + i.lineTotalPaise, 0);
        const prevSubtotal = Math.max(1, order.subtotalPaise);
        const updatedGst = order.gstPaise > 0 ? Math.round((subtotalPaise * order.gstPaise) / prevSubtotal) : 0;
        order.subtotalPaise = subtotalPaise;
        order.gstPaise = updatedGst;
        order.totalPaise = subtotalPaise + updatedGst;
        const priorPayments = await PaymentModel.find({
          orderId: order._id,
          type: PAYMENT_TYPE.PAYMENT,
          isReversed: false,
        }).session(session);
        const totalOrderPaid = priorPayments.reduce((sum, p) => sum + p.amountPaise, 0);
        order.paymentStatus =
          totalOrderPaid <= 0
            ? PAYMENT_STATUS.UNPAID
            : totalOrderPaid >= order.totalPaise
              ? PAYMENT_STATUS.PAID
              : PAYMENT_STATUS.PARTIALLY_PAID;
        if (allItems.length > 0 && allItems.every((i) => i.remainingQty === 0)) {
          order.status = ORDER_STATUS.DELIVERED;
        }
        if (input.internalNotes !== undefined) order.internalNotes = input.internalNotes;
        await order.save({ session });
      });
    } finally {
      await session.endSession();
    }

    await AuditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'ORDER_ITEMS_UPDATED',
      targetModel: 'Order',
      targetId: order._id.toString(),
      metadata: { orderNumber: order.orderNumber, totalPaise: order.totalPaise },
    });

    await NotificationService.notifyCustomer({
      customerId: order.customerId,
      category: 'ORDER',
      title: 'Order Updated',
      body: `Kalaa Enterprise updated order ${order.orderNumber}. New total: ${formatINR(order.totalPaise)}.`,
      url: `/customer/orders/${order._id}`,
      data: { orderId: order._id.toString() },
      sseEvent: 'order:updated',
      ssePayload: order,
    });
    sseHub.emitToAdmins('order:updated', order);

    const items = await OrderItemModel.find({ orderId: order._id });
    return { order, items };
  }

  static async cancelByCustomer(orderId: string, customerId: string, reason?: string) {
    const orderObjId = parseObjectId(orderId, 'order ID');
    const customer = await CustomerModel.findById(customerId).select('isActive status').lean();
    if (!customer || !customer.isActive || customer.status !== 'APPROVED') {
      throw AppError.forbidden('Your account is not active');
    }

    if (await InvoiceModel.exists({ orderId: orderObjId })) {
      throw AppError.badRequest('Cannot cancel an order that already has an invoice');
    }

    const cancelReason = reason?.trim() || 'Cancelled by customer';
    const order = await OrderModel.findOneAndUpdate(
      { _id: orderObjId, customerId, status: ORDER_STATUS.NEW_ORDER },
      {
        $set: {
          status: ORDER_STATUS.CANCELLED,
          cancelledAt: new Date(),
          cancelReason,
        },
      },
      { new: true },
    );
    if (!order) {
      const exists = await OrderModel.exists({ _id: orderObjId, customerId });
      if (!exists) throw AppError.notFound('Order not found');
      throw AppError.badRequest(
        'Only new (unconfirmed) orders can be cancelled directly. Please contact Kalaa Enterprise.',
      );
    }

    await AuditService.log({
      actorType: 'CUSTOMER',
      actorId: customerId,
      action: 'ORDER_CANCELLED_BY_CUSTOMER',
      targetModel: 'Order',
      targetId: order._id.toString(),
      metadata: { orderNumber: order.orderNumber, reason: order.cancelReason },
    });

    await NotificationService.notifyAdmins({
      category: 'ORDER',
      title: 'Order Cancelled by Customer',
      body: `${order.customerSnapshot.companyName} cancelled order ${order.orderNumber}.`,
      url: `/admin/orders/${order._id}`,
      data: { orderId: order._id.toString() },
      sseEvent: 'order:updated',
      ssePayload: order,
    });
    sseHub.emitToCustomer(customerId, 'order:updated', order);

    return order;
  }

  static async recordDelivery(
    orderId: string,
    adminId: string,
    input: {
      deliveryDate: string;
      notes?: string;
      items: Array<{ orderItemId: string; dispatchedQty: number; deliveredQty: number }>;
    },
  ) {
    const orderObjId = parseObjectId(orderId, 'order ID');
    const order = await OrderModel.findById(orderObjId);
    if (!order) throw AppError.notFound('Order not found');
    if (order.status === ORDER_STATUS.CANCELLED) {
      throw AppError.badRequest('Cannot record delivery on a cancelled order');
    }

    const session = await mongoose.startSession();
    let deliveryDoc;

    try {
      await session.withTransaction(async () => {
        const deliveryLines: Array<{
          orderItemId: Types.ObjectId;
          productName: string;
          dispatchedQty: number;
          deliveredQty: number;
        }> = [];

        for (const entry of input.items) {
          if (entry.dispatchedQty === 0 && entry.deliveredQty === 0) continue;
          const item = await OrderItemModel.findOne({
            _id: entry.orderItemId,
            orderId: order._id,
          }).session(session);
          if (!item) throw AppError.notFound('Order item not found');

          const newDispatched = item.dispatchedQty + entry.dispatchedQty;
          if (newDispatched > item.orderedQty) {
            throw AppError.badRequest(
              `Dispatched quantity exceeds ordered quantity for ${item.productSnapshot.name}`,
            );
          }

          const newDelivered = item.deliveredQty + entry.deliveredQty;
          if (newDelivered > item.orderedQty) {
            throw AppError.badRequest(
              `Delivered quantity exceeds ordered quantity for ${item.productSnapshot.name}`,
            );
          }

          item.dispatchedQty = newDispatched;
          item.deliveredQty = newDelivered;
          item.remainingQty = Math.max(0, item.orderedQty - newDelivered);
          await item.save({ session });

          deliveryLines.push({
            orderItemId: item._id,
            productName: item.productSnapshot.name,
            dispatchedQty: entry.dispatchedQty,
            deliveredQty: entry.deliveredQty,
          });
        }

        if (deliveryLines.length === 0) {
          throw AppError.badRequest('Enter at least one dispatched or delivered quantity');
        }

        const [doc] = await DeliveryModel.create(
          [
            {
              orderId: order._id,
              customerId: order.customerId,
              deliveryDate: new Date(input.deliveryDate),
              items: deliveryLines,
              notes: input.notes ?? '',
              recordedBy: new Types.ObjectId(adminId),
            },
          ],
          { session },
        );
        deliveryDoc = doc;

        const allItems = await OrderItemModel.find({ orderId: order._id }).session(session);
        const allDelivered = allItems.every((i) => i.remainingQty === 0);
        const anyDelivered = allItems.some((i) => i.deliveredQty > 0);
        const anyDispatched = allItems.some((i) => i.dispatchedQty > 0);

        if (!order.confirmedAt) order.confirmedAt = new Date();
        if (allDelivered) order.status = ORDER_STATUS.DELIVERED;
        else if (anyDelivered) order.status = ORDER_STATUS.PARTIALLY_DELIVERED;
        else if (anyDispatched) order.status = ORDER_STATUS.DISPATCHED;
        await order.save({ session });
      });
    } finally {
      await session.endSession();
    }

    await AuditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'DELIVERY_RECORDED',
      targetModel: 'Order',
      targetId: order._id.toString(),
      metadata: { orderNumber: order.orderNumber, newStatus: order.status },
    });

    await NotificationService.notifyCustomer({
      customerId: order.customerId,
      category: 'DELIVERY',
      title: order.status === ORDER_STATUS.DELIVERED ? 'Order Delivered' : 'Delivery Update',
      body: `Delivery updated for order ${order.orderNumber} (${order.status.replace(/_/g, ' ')}).`,
      url: `/customer/orders/${order._id}`,
      data: { orderId: order._id.toString(), status: order.status },
      sseEvent: 'order:updated',
      ssePayload: order,
    });
    sseHub.emitToAdmins('order:updated', order);

    return { order, delivery: deliveryDoc };
  }
}
