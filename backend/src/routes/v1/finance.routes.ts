import { Router } from 'express';
import {
  ORDER_STATUS,
  ROLES,
  generateInvoiceSchema,
  ledgerAdjustmentSchema,
  recordPaymentSchema,
  reversePaymentSchema,
  sendLedgerSchema,
  sendReminderSchema,
} from '@kalaa/shared';
import {
  CustomerLedgerModel,
  CustomerModel,
  InvoiceModel,
  OrderModel,
  PaymentModel,
} from '../../database/index.js';
import {
  InvoiceService,
  LedgerService,
  PaymentService,
  ReminderService,
} from '../../services/finance.service.js';
import { streamInvoicePdf, streamLedgerPdf } from '../../services/pdf.service.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { AppError } from '../../utils/AppError.js';
import { parseObjectId } from '../../utils/validation.js';

export const financeRouter = Router();

financeRouter.use(requireAuth);

/* ─── Customer Read-Only Dashboard & Ledger ───────────────────────────────── */

financeRouter.get(
  '/customer/summary',
  requireRole(ROLES.CUSTOMER),
  asyncHandler(async (req, res) => {
    const customerId = req.user!.sub;
    const [customer, totalOrders, pendingOrders, completedOrders, recentOrders] = await Promise.all([
      CustomerModel.findById(customerId).lean(),
      OrderModel.countDocuments({ customerId }),
      OrderModel.countDocuments({
        customerId,
        status: {
          $in: [
            ORDER_STATUS.NEW_ORDER,
            ORDER_STATUS.CONFIRMED,
            ORDER_STATUS.PROCESSING,
            ORDER_STATUS.READY_FOR_DISPATCH,
            ORDER_STATUS.DISPATCHED,
            ORDER_STATUS.PARTIALLY_DELIVERED,
          ],
        },
      }),
      OrderModel.countDocuments({ customerId, status: ORDER_STATUS.DELIVERED }),
      OrderModel.find({ customerId }).sort({ createdAt: -1 }).limit(5).lean(),
    ]);

    if (!customer) throw AppError.notFound('Customer not found');

    res.json({
      success: true,
      data: {
        outstandingPaise: customer.cachedOutstandingPaise,
        totalPaidPaise: customer.cachedTotalPaidPaise,
        totalBilledPaise: customer.cachedTotalBilledPaise,
        lastPaymentAt: customer.lastPaymentAt,
        totalOrders,
        pendingOrders,
        completedOrders,
        recentOrders,
      },
    });
  }),
);

financeRouter.get(
  '/customer/ledger',
  requireRole(ROLES.CUSTOMER),
  asyncHandler(async (req, res) => {
    const customerId = req.user!.sub;
    const [customer, ledger, invoices, payments] = await Promise.all([
      CustomerModel.findById(customerId)
        .select('cachedTotalBilledPaise cachedTotalPaidPaise cachedOutstandingPaise lastPaymentAt')
        .lean(),
      CustomerLedgerModel.find({ customerId })
        .sort({ entryDate: -1, createdAt: -1 })
        .limit(200)
        .lean(),
      InvoiceModel.find({ customerId }).sort({ issuedAt: -1 }).limit(100).lean(),
      PaymentModel.find({ customerId }).sort({ paymentDate: -1 }).limit(100).lean(),
    ]);
    if (!customer) throw AppError.notFound('Customer not found');

    res.json({
      success: true,
      data: {
        summary: {
          totalBilledPaise: customer.cachedTotalBilledPaise,
          totalPaidPaise: customer.cachedTotalPaidPaise,
          outstandingPaise: customer.cachedOutstandingPaise,
          lastPaymentAt: customer.lastPaymentAt,
        },
        ledger,
        invoices,
        payments,
      },
    });
  }),
);

financeRouter.get(
  '/customer/ledger/pdf',
  requireRole(ROLES.CUSTOMER),
  asyncHandler(async (req, res) => {
    const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined;
    const toDate = typeof req.query.toDate === 'string' ? req.query.toDate : undefined;
    const stmt = await LedgerService.getStatement(req.user!.sub, { fromDate, toDate });
    streamLedgerPdf(stmt, res);
  }),
);

financeRouter.get(
  '/invoices',
  asyncHandler(async (req, res) => {
    const isAdmin = req.user!.role === ROLES.SUPER_ADMIN;
    const filter: Record<string, unknown> = isAdmin ? {} : { customerId: req.user!.sub };
    if (isAdmin && typeof req.query.customerId === 'string' && req.query.customerId) {
      filter.customerId = parseObjectId(req.query.customerId, 'customer ID');
    }
    const invoices = await InvoiceModel.find(filter).sort({ issuedAt: -1 }).limit(150).lean();
    res.json({ success: true, data: invoices });
  }),
);

financeRouter.post(
  '/invoices',
  requireRole(ROLES.SUPER_ADMIN),
  validateBody(generateInvoiceSchema),
  asyncHandler(async (req, res) => {
    const invoice = await InvoiceService.generateFromOrder(req.user!.sub, req.body);
    res.status(201).json({ success: true, data: invoice });
  }),
);

financeRouter.get(
  '/invoices/:id',
  asyncHandler(async (req, res) => {
    const invoiceObjId = parseObjectId(String(req.params.id), 'invoice ID');
    const isAdmin = req.user!.role === ROLES.SUPER_ADMIN;
    const filter: Record<string, unknown> = { _id: invoiceObjId };
    if (!isAdmin) filter.customerId = req.user!.sub;

    const invoice = await InvoiceModel.findOne(filter).lean();
    if (!invoice) throw AppError.notFound('Invoice not found');
    res.json({ success: true, data: invoice });
  }),
);

financeRouter.get(
  '/invoices/:id/pdf',
  asyncHandler(async (req, res) => {
    const invoiceObjId = parseObjectId(String(req.params.id), 'invoice ID');
    const isAdmin = req.user!.role === ROLES.SUPER_ADMIN;
    const filter: Record<string, unknown> = { _id: invoiceObjId };
    if (!isAdmin) filter.customerId = req.user!.sub;

    const invoice = await InvoiceModel.findOne(filter).lean();
    if (!invoice) throw AppError.notFound('Invoice not found');
    streamInvoicePdf(invoice, res);
  }),
);

/* ─── Admin Payments, Adjustments, Outstanding & Reminders ────────────────── */

financeRouter.get(
  '/payments',
  requireRole(ROLES.SUPER_ADMIN),
  asyncHandler(async (req, res) => {
    const filter: Record<string, unknown> = {};
    if (typeof req.query.customerId === 'string' && req.query.customerId) {
      filter.customerId = parseObjectId(req.query.customerId, 'customer ID');
    }
    const payments = await PaymentModel.find(filter)
      .populate('customerId', 'name companyName customerCode mobile')
      .sort({ paymentDate: -1, createdAt: -1 })
      .limit(200)
      .lean();
    res.json({ success: true, data: payments });
  }),
);

financeRouter.post(
  '/payments',
  requireRole(ROLES.SUPER_ADMIN),
  validateBody(recordPaymentSchema),
  asyncHandler(async (req, res) => {
    const rawHeaderKey = req.headers['idempotency-key'] as string | undefined;
    if (rawHeaderKey && (rawHeaderKey.trim().length < 8 || rawHeaderKey.trim().length > 128)) {
      throw AppError.badRequest('Invalid Idempotency-Key header');
    }
    const idempotencyKey = rawHeaderKey?.trim() || req.body.idempotencyKey;
    const result = await PaymentService.recordPayment(req.user!.sub, {
      ...req.body,
      idempotencyKey,
    });
    res.status(result.deduplicated ? 200 : 201).json({ success: true, data: result });
  }),
);

financeRouter.post(
  '/payments/:id/reverse',
  requireRole(ROLES.SUPER_ADMIN),
  validateBody(reversePaymentSchema),
  asyncHandler(async (req, res) => {
    const reversal = await PaymentService.reversePayment(
      req.user!.sub,
      String(req.params.id),
      req.body.reason,
    );
    res.status(201).json({ success: true, data: reversal });
  }),
);

financeRouter.post(
  '/ledger/adjustments',
  requireRole(ROLES.SUPER_ADMIN),
  validateBody(ledgerAdjustmentSchema),
  asyncHandler(async (req, res) => {
    const entry = await PaymentService.createAdjustment(req.user!.sub, req.body);
    res.status(201).json({ success: true, data: entry });
  }),
);

financeRouter.get(
  '/customers/:id/reconcile',
  requireRole(ROLES.SUPER_ADMIN),
  asyncHandler(async (req, res) => {
    const report = await LedgerService.reconcileCustomerBalance(String(req.params.id));
    res.json({ success: true, data: report });
  }),
);

financeRouter.get(
  '/customers/:id/ledger',
  requireRole(ROLES.SUPER_ADMIN),
  asyncHandler(async (req, res) => {
    const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined;
    const toDate = typeof req.query.toDate === 'string' ? req.query.toDate : undefined;
    const stmt = await LedgerService.getStatement(String(req.params.id), { fromDate, toDate });
    res.json({ success: true, data: stmt });
  }),
);

financeRouter.get(
  '/customers/:id/ledger/pdf',
  requireRole(ROLES.SUPER_ADMIN),
  asyncHandler(async (req, res) => {
    const fromDate = typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined;
    const toDate = typeof req.query.toDate === 'string' ? req.query.toDate : undefined;
    const stmt = await LedgerService.getStatement(String(req.params.id), { fromDate, toDate });
    streamLedgerPdf(stmt, res);
  }),
);

financeRouter.post(
  '/customers/:id/ledger/send',
  requireRole(ROLES.SUPER_ADMIN),
  validateBody(sendLedgerSchema),
  asyncHandler(async (req, res) => {
    const result = await LedgerService.sendStatement(req.user!.sub, String(req.params.id), req.body);
    res.status(201).json({ success: true, data: result });
  }),
);

financeRouter.get(
  '/outstanding',
  requireRole(ROLES.SUPER_ADMIN),
  asyncHandler(async (req, res) => {
    const sortBy = String(req.query.sort ?? 'highest');
    let sort: Record<string, 1 | -1> = { cachedOutstandingPaise: -1 };
    if (sortBy === 'lowest') sort = { cachedOutstandingPaise: 1 };
    else if (sortBy === 'oldest') sort = { lastPaymentAt: 1, cachedOutstandingPaise: -1 };
    else if (sortBy === 'name') sort = { name: 1 };

    const customers = await CustomerModel.find({ cachedOutstandingPaise: { $gt: 0 } })
      .select(
        'customerCode name companyName mobile cachedTotalBilledPaise cachedTotalPaidPaise cachedOutstandingPaise lastPaymentAt',
      )
      .sort(sort)
      .lean();

    res.json({ success: true, data: customers });
  }),
);

financeRouter.post(
  '/reminders',
  requireRole(ROLES.SUPER_ADMIN),
  validateBody(sendReminderSchema),
  asyncHandler(async (req, res) => {
    const result = await ReminderService.sendReminder(req.user!.sub, req.body);
    res.status(201).json({ success: true, data: result });
  }),
);

financeRouter.get(
  '/reminders',
  requireRole(ROLES.SUPER_ADMIN),
  asyncHandler(async (req, res) => {
    const history = await ReminderService.listHistory(
      typeof req.query.customerId === 'string' ? req.query.customerId : undefined,
    );
    res.json({ success: true, data: history });
  }),
);
