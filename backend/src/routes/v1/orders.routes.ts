import { Router } from 'express';
import {
  ROLES,
  adminUpdateOrderItemsSchema,
  cancelOrderSchema,
  createOrderSchema,
  recordDeliverySchema,
  updateOrderStatusSchema,
} from '@kalaa/shared';
import { DeliveryModel, InvoiceModel, OrderItemModel, OrderModel } from '../../database/index.js';
import { OrderService } from '../../services/order.service.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { AppError } from '../../utils/AppError.js';
import { escapeRegex, parseObjectId } from '../../utils/validation.js';

export const ordersRouter = Router();

ordersRouter.use(requireAuth);

/* ─── Place Order (Customer) ──────────────────────────────────────────────── */
ordersRouter.post(
  '/',
  requireRole(ROLES.CUSTOMER),
  validateBody(createOrderSchema),
  asyncHandler(async (req, res) => {
    const rawHeaderKey = req.headers['idempotency-key'] as string | undefined;
    if (rawHeaderKey && (rawHeaderKey.trim().length < 8 || rawHeaderKey.trim().length > 128)) {
      throw AppError.badRequest('Invalid Idempotency-Key header');
    }
    const idempotencyKey = rawHeaderKey?.trim() || req.body.idempotencyKey;
    const result = await OrderService.placeOrder(req.user!.sub, {
      ...req.body,
      idempotencyKey,
    });
    res.status(result.deduplicated ? 200 : 201).json({ success: true, data: result });
  }),
);

/* ─── List Orders (Isolated for Customer, Full for Admin) ─────────────────── */
ordersRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const isAdmin = req.user!.role === ROLES.SUPER_ADMIN;
    const filter: Record<string, unknown> = isAdmin ? {} : { customerId: req.user!.sub };

    if (typeof req.query.status === 'string' && req.query.status && req.query.status !== 'ALL') {
      filter.status = req.query.status;
    }
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const q = escapeRegex(req.query.q.trim());
      filter.$or = isAdmin
        ? [
            { orderNumber: { $regex: q, $options: 'i' } },
            { 'customerSnapshot.name': { $regex: q, $options: 'i' } },
            { 'customerSnapshot.companyName': { $regex: q, $options: 'i' } },
            { 'customerSnapshot.mobile': { $regex: q, $options: 'i' } },
            { 'customerSnapshot.customerCode': { $regex: q, $options: 'i' } },
          ]
        : [
            { orderNumber: { $regex: q, $options: 'i' } },
            { customerNotes: { $regex: q, $options: 'i' } },
          ];
    }

    const orders = await OrderModel.find(filter)
      .select(isAdmin ? '' : '-internalNotes')
      .sort({ createdAt: -1 })
      .limit(150)
      .lean();
    res.json({ success: true, data: orders });
  }),
);

/* ─── Order Detail (Ownership-checked for Customer) ───────────────────────── */
ordersRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const orderObjId = parseObjectId(String(req.params.id), 'order ID');
    const isAdmin = req.user!.role === ROLES.SUPER_ADMIN;
    const filter: Record<string, unknown> = { _id: orderObjId };
    if (!isAdmin) filter.customerId = req.user!.sub;

    const order = await OrderModel.findOne(filter)
      .select(isAdmin ? '' : '-internalNotes')
      .lean();
    if (!order) throw AppError.notFound('Order not found');

    const [items, deliveries, invoice] = await Promise.all([
      OrderItemModel.find({ orderId: order._id }).lean(),
      DeliveryModel.find({ orderId: order._id }).sort({ deliveryDate: -1 }).lean(),
      InvoiceModel.findOne({ orderId: order._id }).select('invoiceNumber status grandTotalPaise outstandingPaise issuedAt').lean(),
    ]);

    res.json({ success: true, data: { order, items, deliveries, invoice } });
  }),
);

/* ─── Customer Cancel (New Orders Only) ───────────────────────────────────── */
ordersRouter.post(
  '/:id/cancel',
  requireRole(ROLES.CUSTOMER),
  validateBody(cancelOrderSchema),
  asyncHandler(async (req, res) => {
    const order = await OrderService.cancelByCustomer(
      String(req.params.id),
      req.user!.sub,
      req.body.reason,
    );
    res.json({ success: true, data: order });
  }),
);

/* ─── Admin Controls ──────────────────────────────────────────────────────── */
ordersRouter.patch(
  '/:id/status',
  requireRole(ROLES.SUPER_ADMIN),
  validateBody(updateOrderStatusSchema),
  asyncHandler(async (req, res) => {
    const order = await OrderService.updateStatus(String(req.params.id), req.user!.sub, req.body);
    res.json({ success: true, data: order });
  }),
);

ordersRouter.patch(
  '/:id/items',
  requireRole(ROLES.SUPER_ADMIN),
  validateBody(adminUpdateOrderItemsSchema),
  asyncHandler(async (req, res) => {
    const result = await OrderService.adminUpdateOrderItems(
      String(req.params.id),
      req.user!.sub,
      req.body,
    );
    res.json({ success: true, data: result });
  }),
);

ordersRouter.post(
  '/:id/deliveries',
  requireRole(ROLES.SUPER_ADMIN),
  validateBody(recordDeliverySchema),
  asyncHandler(async (req, res) => {
    const result = await OrderService.recordDelivery(
      String(req.params.id),
      req.user!.sub,
      req.body,
    );
    res.json({ success: true, data: result });
  }),
);
